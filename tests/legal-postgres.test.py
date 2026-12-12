"""Terms acceptance on a disposable database with two synthetic identities."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("booking_fixture", ROOT / "tests/atomic-booking-postgres.test.py")
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


class TermsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fixture.AtomicBookingTests.setUpClass()
        cls.addClassCleanup(fixture.AtomicBookingTests.tearDownClass)
        fixture.AtomicBookingTests.sql("""
          CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
          INSERT INTO auth.users (id)
          SELECT DISTINCT owner_id FROM user_roles ON CONFLICT DO NOTHING;
        """)
        fixture.AtomicBookingTests.sql(
            (ROOT / "supabase/migrations/20261212112500_lavaflow_terms_acceptances.sql").read_text()
        )

    def test_acceptance_is_private_and_idempotent(self):
        sql = fixture.AtomicBookingTests.sql
        status = "SELECT public.lavaflow_current_terms('2026-12-12-v1');"
        accept = "SELECT public.lavaflow_current_terms('2026-12-12-v1', true);"
        self.assertEqual(sql(status, user=fixture.OWNER), "f")
        self.assertEqual(sql(accept, user=fixture.OWNER), "t")
        self.assertEqual(sql(accept, user=fixture.OWNER), "t")
        self.assertEqual(sql(status, user=fixture.OWNER), "t")
        self.assertEqual(sql(status, user=fixture.OTHER), "f")
        self.assertIn("permission denied", sql(status, user="", role="anon", ok=False))
        self.assertIn("permission denied", sql("SELECT * FROM lavaflow_private.terms_acceptances;", user=fixture.OTHER, ok=False))
        self.assertIn("Terms version changed", sql("SELECT lavaflow_current_terms('invalid', true);", user=fixture.OTHER, ok=False))
        self.assertEqual(sql("SELECT count(*) FROM lavaflow_private.terms_acceptances;"), "1")


if __name__ == "__main__":
    unittest.main()
