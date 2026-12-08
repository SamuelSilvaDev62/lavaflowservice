"""Pilot feedback RLS, platform-admin isolation and demo exclusion against a disposable database only."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('demo_fixture', ROOT / 'tests/demo-policy-postgres.test.py')
demo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(demo)
fixture = demo.fixture


class PilotTests(demo.DemoPolicyTests):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.sql((ROOT / 'drizzle/migrations/0008_pilot_feedback_and_platform_admins.sql').read_text())

    def test_feedback_insert_only_for_own_user_and_tenant(self):
        ok = self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind,message) VALUES ('{fixture.OWNER}','{fixture.ATTENDANT}','problema','tela travou') RETURNING kind;", user=fixture.ATTENDANT)
        self.assertIn('problema', ok)
        self.assertIn('row-level security', self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind,message) VALUES ('{fixture.OTHER}','{fixture.ATTENDANT}','problema','outro tenant');", user=fixture.ATTENDANT, ok=False))
        self.assertIn('row-level security', self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind,message) VALUES ('{fixture.OWNER}','{fixture.OWNER}','problema','em nome de outro');", user=fixture.ATTENDANT, ok=False))
        self.assertIn('permission denied', self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind,message) VALUES ('{fixture.OWNER}','{fixture.OWNER}','problema','anon');", user='', role='anon', ok=False))

    def test_feedback_not_readable_by_other_tenant_nor_editable(self):
        self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind,score) VALUES ('{fixture.OWNER}','{fixture.OWNER}','pesquisa',9);", user=fixture.OWNER)
        self.assertEqual(self.sql("SELECT count(*) FROM pilot_feedback;", user=fixture.OTHER), '0')
        self.assertIn('permission denied', self.sql("UPDATE pilot_feedback SET score=0;", user=fixture.OWNER, ok=False))
        self.assertIn('permission denied', self.sql("DELETE FROM pilot_feedback;", user=fixture.OWNER, ok=False))
        self.assertIn('check', self.sql(f"INSERT INTO pilot_feedback(owner_id,user_id,kind) VALUES ('{fixture.OWNER}','{fixture.OWNER}','pesquisa');", user=fixture.OWNER, ok=False).lower())

    def test_platform_admins_service_only(self):
        for role in ['authenticated', 'anon']:
            self.assertIn('permission denied', self.sql("SELECT * FROM platform_admins;", user=fixture.OWNER, role=role, ok=False))
        self.assertIn('permission denied', self.sql(f"INSERT INTO platform_admins VALUES ('{fixture.OWNER}');", user=fixture.OWNER, ok=False))

    def test_pilot_scope_excludes_demo(self):
        ids = self.sql("SET ROLE service_role; SELECT string_agg(owner_id::text, ',') FROM admin_real_tenants;")
        self.assertNotIn(fixture.OWNER, ids)
        self.assertIn(fixture.OTHER, ids)


if __name__ == '__main__':
    unittest.main()
