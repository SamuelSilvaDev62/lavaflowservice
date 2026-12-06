"""Separate inspection and wash start on a disposable database."""
import concurrent.futures
import importlib.util
from pathlib import Path
import unittest
import uuid

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("fixture", root / "tests/atomic-booking-postgres.test.py")
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
db = fixture.AtomicBookingTests
owner, other, employee, attendant = fixture.OWNER, fixture.OTHER, fixture.EMPLOYEE, fixture.ATTENDANT

class InspectionWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db.setUpClass()
        cls.addClassCleanup(db.tearDownClass)
        db.sql("""
          CREATE TABLE empresa (owner_id uuid PRIMARY KEY, exigir_checklist_inicial boolean NOT NULL);
          ALTER TABLE funcionarios ADD COLUMN ativo boolean DEFAULT true,
            ADD COLUMN perm_realizar_checklist boolean DEFAULT true, ADD COLUMN perm_iniciar_atendimento boolean DEFAULT true,
            ADD COLUMN perm_ver_apenas_atribuidos boolean DEFAULT true, ADD COLUMN perm_ver_todos_veiculos boolean DEFAULT false;
          ALTER TABLE ordens_servico ADD COLUMN iniciado_em timestamptz;
          CREATE TABLE equipe_auditoria (owner_id uuid, funcionario_id uuid, ordem_id uuid, acao text, metadata jsonb);
        """)
        for name in ["20260622110000_checklist_inicial_os.sql"]:
            db.sql((root / "supabase/migrations" / name).read_text())
        db.sql((root / "supabase/migrations/20260622120000_checklist_upsell_oportunidades.sql").read_text())
        db.sql("GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;")
        db.sql((root / "drizzle/migrations/0009_separar_vistoria_e_lavagem.sql").read_text())

    def setUp(self):
        self.order = str(uuid.uuid4())
        db.sql(f"""INSERT INTO empresa(owner_id, exigir_checklist_inicial) VALUES ('{owner}',true)
           ON CONFLICT (owner_id) DO UPDATE SET exigir_checklist_inicial=true;
           UPDATE funcionarios SET perm_iniciar_atendimento=true WHERE id='{employee}';
           INSERT INTO ordens_servico(id,owner_id,cliente_id,funcionario_id,valor)
             VALUES('{self.order}','{owner}','{fixture.CLIENT}','{employee}',80);""")

    def save(self, state="concluido", staff=employee, account=owner, ok=True, role="service_role"):
        return db.sql(f"""SELECT registrar_vistoria_entrada('{account}','{self.order}','{staff}','{state}',
          '[]','Risco anterior','[{{"origem_item_chave":"risco","origem_item_label":"Risco","servico_sugerido":"Polimento","motivo":"Risco"}}]');""",
          user="", role=role, ok=ok)

    def start(self, staff=None, actor=attendant, ok=True, role="service_role"):
        who = f"'{staff}',NULL" if staff else f"NULL,'{actor}'"
        return db.sql(f"SELECT iniciar_lavagem_os('{owner}','{self.order}',{who});",user="",role=role,ok=ok)

    def state(self):
        return db.sql(f"""SELECT status||'|'||checklist_inicial_status||'|'||
          (iniciado_em IS NULL)::text||'|'||valor FROM ordens_servico WHERE id='{self.order}';""")

    def test_save_does_not_start_and_repeated_wash_is_audited_once(self):
        self.assertIn("Salve a vistoria", self.start(staff=employee, ok=False))
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda _: self.save(), range(6)))
        self.assertEqual(self.state(), "aguardando|concluido|true|80")
        self.assertEqual(db.sql(f"SELECT count(*) FROM os_checklists WHERE ordem_id='{self.order}'"), "1")
        self.assertEqual(db.sql(f"SELECT count(*) FROM os_upsell_oportunidades WHERE ordem_id='{self.order}' AND status='sugerida'"), "1")
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda n: self.start(staff=employee if n % 2 else None), range(8)))
        self.assertEqual(self.state(), "em_lavagem|concluido|false|80")
        self.assertEqual(db.sql(f"SELECT count(*) FROM equipe_auditoria WHERE ordem_id='{self.order}' AND acao='iniciou_atendimento'"), "1")

    def test_skip_is_only_optional_and_does_not_start(self):
        self.assertIn("obrigatória",self.save(state="pulado", ok=False))
        db.sql(f"UPDATE empresa SET exigir_checklist_inicial=false WHERE owner_id='{owner}'")
        self.save(state="pulado")
        self.assertEqual(self.state(), "aguardando|pulado|true|80")
        self.start(staff=employee)
        self.assertEqual(self.state(), "em_lavagem|pulado|false|80")

    def test_permissions_and_tenant(self):
        self.assertIn("permission denied", self.start(role="anon", ok=False))
        self.assertIn("permission denied", self.save(role="authenticated", ok=False))
        self.assertIn("permissão", self.save(account=other, ok=False))
        self.assertIn("não encontrada", self.save(staff=fixture.FALLBACK,ok=False))
        self.assertIn("permissão", self.start(actor=other,ok=False))
        db.sql(f"UPDATE funcionarios SET perm_iniciar_atendimento=false WHERE id='{employee}'")
        self.save()
        self.assertIn("permissão", self.start(staff=employee,ok=False))
        self.assertEqual(self.state(), "aguardando|concluido|true|80")

if __name__ == "__main__":
    unittest.main()
