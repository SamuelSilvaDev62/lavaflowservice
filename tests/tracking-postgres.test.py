"""Exercise the public lookup against the existing booking and work-order fixture."""
import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("fixture", ROOT / "tests/atomic-booking-postgres.test.py")
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


class TrackingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        db = fixture.AtomicBookingTests
        db.setUpClass()
        cls.addClassCleanup(db.tearDownClass)
        cls.sql = staticmethod(db.sql)
        db.sql(f"""CREATE TABLE empresa(owner_id uuid, slug text);
          INSERT INTO empresa VALUES ('{fixture.OWNER}','oficina'),('{fixture.OTHER}','outra');
          GRANT SELECT ON empresa TO service_role;""")
        db.sql((ROOT / "drizzle/migrations/0008_acompanhamento_privado.sql").read_text())

    def test_lifecycle_and_privacy(self):
        booking = fixture.AtomicBookingTests().booking()
        digest = "a" * 64
        def state(slug="oficina", fingerprint=digest):
            return self.sql(f"SELECT consultar_acompanhamento('{slug}','{fingerprint}')", user="", role="service_role")
        def update(fields):
            self.sql(f"UPDATE agendamentos SET {fields} WHERE id='{booking}'")
        update(f"acompanhamento_hash='{digest}', acompanhamento_expira_em=now()+interval '7 days'")
        self.assertEqual(state(), "solicitado")
        self.assertEqual(state("outra"), "")
        self.assertEqual(state(fingerprint="b"*64), "")
        self.assertIn("permission denied", self.sql(f"SELECT consultar_acompanhamento('oficina','{digest}')", user="", role="anon", ok=False))
        update("status='confirmado'")
        self.assertEqual(state(), "confirmado")
        order = fixture.AtomicBookingTests().convert(booking)
        self.assertEqual(state(), "recebido")
        for internal, public in [("em_lavagem","lavagem"),("finalizacao","lavagem"),("pronto","pronto"),("entregue","entregue")]:
            self.sql(f"UPDATE ordens_servico SET status='{internal}' WHERE id='{order}'")
            self.assertEqual(state(), public)
        update("status='cancelado'")
        self.assertEqual(state(), "cancelado")
        update("acompanhamento_expira_em=now()")
        self.assertEqual(state(), "")
        update("acompanhamento_hash=NULL, acompanhamento_expira_em=now()+interval '7 days'")
        self.assertEqual(state(), "")


if __name__ == "__main__":
    unittest.main()
