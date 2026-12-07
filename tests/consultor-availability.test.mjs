import test from "node:test";
import assert from "node:assert/strict";
import { consultorAvailability } from "../src/lib/consultor-availability.ts";

test("Consultor não prossegue sem autorização explícita da empresa", () => {
  for (const aiEnabled of [undefined, null, false]) {
    assert.equal(consultorAvailability({ canReadSettings: true, aiEnabled, gatewayConfigured: true }), "consent_required");
  }
});
test("Consultor distingue bloqueio de leitura, ambiente sem IA e pronto", () => {
  assert.equal(consultorAvailability({ canReadSettings: false, aiEnabled: true, gatewayConfigured: true }), "settings_unavailable");
  assert.equal(consultorAvailability({ canReadSettings: true, aiEnabled: true, gatewayConfigured: false }), "gateway_unconfigured");
  assert.equal(consultorAvailability({ canReadSettings: true, aiEnabled: true, gatewayConfigured: true }), "ready");
});
