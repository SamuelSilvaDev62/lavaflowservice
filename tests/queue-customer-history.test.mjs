import test from "node:test";
import assert from "node:assert/strict";
import { formatElapsedTime } from "../src/lib/elapsed-time.ts";
import { addCustomerOrders, summarizeCustomerHistory } from "../src/lib/customer-history.ts";
test("tempo de espera usa minutos, horas e dias e trata datas inválidas", () => {
  const now = Date.parse("2026-12-06T10:00:00Z");
  const ago = minutes => new Date(now - minutes * 60000).toISOString();
  assert.equal(formatElapsedTime(ago(45), now), "45 min");
  assert.equal(formatElapsedTime(ago(140), now), "2h 20min");
  assert.equal(formatElapsedTime(ago(4668 * 60 + 23), now), "194d 12h");
  assert.equal(formatElapsedTime(ago(1440), now), "1d");
  assert.equal(formatElapsedTime("invalid", now), "—");
  assert.equal(formatElapsedTime(ago(-10), now), "0 min");
});
test("clientes antigos não são classificados como sem histórico; valores continuam em 90 dias", () => {
  const history = new Map();
  const cutoff = "2026-09-07T00:00:00Z";
  addCustomerOrders(history, [{ cliente_id: "a", created_at: "2026-06-01T00:00:00Z", valor: 120 }], cutoff);
  addCustomerOrders(history, [{ cliente_id: "b", created_at: "2026-11-30T00:00:00Z", valor: 80 }], cutoff);
  assert.equal(history.get("a").visitas, 0);
  assert.equal(history.get("a").ultima_os, "2026-06-01T00:00:00Z");
  const result = summarizeCustomerHistory([...history.values(), { ultima_os: null, visitas: 0, total_gasto: 0 }]);
  assert.deepEqual(result, { total: 3, withOrders: 2, withoutOrders: 1, recent: 1, value90: 80 });
});
