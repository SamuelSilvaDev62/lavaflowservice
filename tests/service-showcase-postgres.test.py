"""Showcase versioning, isolation and price snapshots on the repository's disposable PG fixture."""
import importlib.util
import json
from pathlib import Path
import unittest
import uuid

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("booking_fixture", ROOT / "tests/atomic-booking-postgres.test.py")
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


class ShowcaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fixture.AtomicBookingTests.setUpClass()
        cls.addClassCleanup(fixture.AtomicBookingTests.tearDownClass)
        fixture.AtomicBookingTests.sql("""
          CREATE TABLE auth.users (id uuid PRIMARY KEY);
          INSERT INTO auth.users SELECT DISTINCT owner_id FROM user_roles;
          ALTER TABLE servicos ADD COLUMN nome text NOT NULL DEFAULT 'Legado', ADD COLUMN ativo boolean DEFAULT true;
          ALTER TABLE agendamentos ADD COLUMN origem text NOT NULL DEFAULT 'interno';
          GRANT INSERT, UPDATE ON servicos TO authenticated;
          CREATE POLICY servicos_write ON servicos FOR ALL TO authenticated
            USING (owner_id = current_owner_id() AND has_any_role(auth.uid(), ARRAY['owner','admin']::app_role[]))
            WITH CHECK (owner_id = current_owner_id() AND has_any_role(auth.uid(), ARRAY['owner','admin']::app_role[]));
        """)
        fixture.AtomicBookingTests.sql((ROOT / "supabase/migrations/20260620043000_servicos_gestao_avancada.sql").read_text())
        fixture.AtomicBookingTests.sql((ROOT / "drizzle/migrations/0007_vitrine_servicos.sql").read_text())

    def setUp(self):
        self.id = str(uuid.uuid4())
        self.form = dict(nome="Lavagem guiada", categoria="Lavagem", preco_padrao=80, preco_pequeno=50,
            preco_medio=None, preco_grande=125, tempo_estimado_min=45, pontos_gerados=0, comissao_tipo=None,
            comissao_valor=0, descricao="Descrição confirmada", ativo=True, disponivel_online=True,
            respostas=[dict(item="Privado", estado="desconhecido")], sugestao_pendente=False,
            vitrine_detalhes=dict(inclusos=["Rodas"], extras=["Bancos"], duvidas=[]))

    def save(self, version, publish, user=fixture.OWNER, ok=True):
        payload = json.dumps(self.form, ensure_ascii=False).replace("'", "''")
        return fixture.AtomicBookingTests.sql(f"SELECT salvar_vitrine_servico('{self.id}', {version}, '{payload}'::jsonb, {str(publish).lower()})",
                      user=user, ok=ok)

    def public(self, owner=fixture.OWNER):
        return fixture.AtomicBookingTests.sql(f"SELECT row_to_json(s) FROM get_servicos_publicos('{owner}') s WHERE s.id='{self.id}'",
                      user="", role="anon")

    def reserve(self, size, price, hour="15:00", ok=True):
        quoted_size = f"'{size}'" if size else "NULL"
        return fixture.AtomicBookingTests.sql(f"""INSERT INTO agendamentos (owner_id, cliente_id, servico_id, data_agendada, hora_agendada,
          origem, porte_veiculo, preco_reservado) VALUES ('{fixture.OWNER}','{fixture.CLIENT}','{self.id}',
          '2031-05-10','{hour}','publico',{quoted_size},{price}) RETURNING id;""", role="service_role", user="", ok=ok)

    def test_draft_publication_revision_and_isolation(self):
        self.assertEqual(self.save(0, False), "1")
        self.assertEqual(self.public(), "")
        self.assertIn("permission denied", fixture.AtomicBookingTests.sql("SELECT rascunho FROM servico_vitrine_edicoes", user="", role="anon", ok=False))
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT count(*) FROM servico_vitrine_edicoes WHERE id='{self.id}'", user=fixture.OTHER), "0")
        self.assertEqual(self.save(1, True), "2")
        self.assertEqual(self.public(fixture.OTHER), "")
        confirmed = self.public()
        self.assertIn("Descrição confirmada", confirmed)
        self.assertNotIn("Privado", confirmed)
        self.form.update(descricao="Nova redação", preco_grande=155, nome="Outro nome")
        self.assertEqual(self.save(2, False), "3")
        self.assertEqual(self.public(), confirmed)
        self.assertIn("versão", self.save(2, True, ok=False))
        self.assertEqual(self.save(3, True), "4")
        self.assertIn("Nova redação", self.public())
        self.assertIn("Sem permissão", self.save(4, True, user=fixture.ATTENDANT, ok=False))
        self.assertTrue(self.save(0, True, user=fixture.OTHER, ok=False))
        self.assertEqual(self.public(fixture.OTHER), "")
        self.form["ativo"] = False
        self.save(4, True)
        self.assertEqual(self.public(), "")
        self.form.update(ativo=True, disponivel_online=False)
        self.save(5, True)
        self.assertEqual(self.public(), "")

    def test_quoted_sizes_survive_text_edits_and_conversion(self):
        self.save(0, True)
        before = self.reserve("pequeno", 50, "14:00")
        other = self.reserve("grande", 125, "14:30")
        self.form.update(descricao="Apenas outra redação")
        self.save(1, True)
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT tempo_estimado_min||'|'||preco_grande FROM servicos WHERE id='{self.id}'"), "45|125")
        self.form["preco_grande"] = 170
        self.save(2, True)
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT preco_reservado FROM agendamentos WHERE id='{before}'"), "50")
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT porte_veiculo||'|'||preco_reservado FROM agendamentos WHERE id='{other}'"), "grande|125")
        self.assertIn("preço mudou", self.reserve("grande", 125, ok=False))
        self.assertIn("porte", self.reserve(None, "NULL", ok=False))
        order = fixture.AtomicBookingTests.sql(f"SELECT iniciar_atendimento_atomico('{fixture.OWNER}','{other}',NULL)", user=fixture.OWNER)
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT valor FROM ordens_servico WHERE id='{order}'"), "125")

    def test_explicit_service_change_does_not_keep_another_services_price(self):
        self.save(0, True)
        booking = self.reserve("grande", 125, "13:00")
        fixture.AtomicBookingTests.sql(f"UPDATE agendamentos SET servico_id='{fixture.SERVICE}' WHERE id='{booking}'", user=fixture.OWNER)
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT preco_reservado FROM agendamentos WHERE id='{booking}'"), "80")

    def test_legacy_and_unavailable_bookings(self):
        self.id = fixture.SERVICE
        self.assertIsNone(json.loads(self.public())["vitrine_detalhes"])
        old = self.reserve(None, "NULL", "16:00")
        self.assertEqual(fixture.AtomicBookingTests.sql(f"SELECT preco_reservado FROM agendamentos WHERE id='{old}'"), "80")
        self.id = fixture.AtomicBookingTests.sql(f"SELECT id FROM servicos WHERE owner_id='{fixture.OTHER}' LIMIT 1")
        self.assertIn("indisponível", self.reserve("medio", "NULL", ok=False))
        self.id = str(uuid.uuid4())
        self.form["disponivel_online"] = False
        self.save(0, True)
        self.assertIn("indisponível", self.reserve("pequeno", 50, ok=False))


if __name__ == "__main__":
    unittest.main()
