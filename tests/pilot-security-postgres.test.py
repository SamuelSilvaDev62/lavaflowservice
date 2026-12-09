"""Run the pilot migration and defensive checks on a disposable PostgreSQL instance."""
import importlib.util
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('audit_fixture', root / 'tests/atomic-booking-postgres.test.py')
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)

class PilotSecurity(fixture.AtomicBookingTests):
    def test_pilot_security_policies(self):
        for name in ('tests/fixtures/pilot-security-schema.sql',
                     'drizzle/migrations/0009_pilot_security.sql',
                     'drizzle/migrations/0010_pilot_pin_private.sql',
                     'tests/fixtures/pilot-security-assertions.sql'):
            self.sql((root / name).read_text())

if __name__ == '__main__':
    result = unittest.TextTestRunner(verbosity=2).run(unittest.TestSuite([PilotSecurity('test_pilot_security_policies')]))
    raise SystemExit(not result.wasSuccessful())
