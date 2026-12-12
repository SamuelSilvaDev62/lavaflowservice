import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { configuredEmail, needsTermsAcceptance, TERMS_VERSION } from "../src/lib/legal.ts";

const cutoff = "2026-12-12T12:00:00Z";
test("o aceite não interrompe contas existentes nem é ligado por configuração inválida", () => {
  assert.equal(needsTermsAcceptance(cutoff), false);
  assert.equal(needsTermsAcceptance(cutoff, "inválido"), false);
  assert.equal(needsTermsAcceptance("2026-12-12T11:59:59Z", cutoff), false);
  assert.equal(needsTermsAcceptance("2026-12-12T09:00:00-03:00", cutoff), true);
});

test("o aceite usa a versão dos termos exibidos no app", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261212112500_lavaflow_terms_acceptances.sql", import.meta.url), "utf8");
  assert.ok(sql.includes(`p_version IS DISTINCT FROM '${TERMS_VERSION}'`));
});

test("endereços ausentes ou inválidos não retornam destino fictício", () => {
  assert.equal(configuredEmail(), undefined);
  assert.equal(configuredEmail("contato não configurado"), undefined);
  assert.equal(configuredEmail("  privacidade@example.test  "), "privacidade@example.test");
});
