import assert from "node:assert/strict";
import { test } from "node:test";
import { pilotAccessDecisionSchema, pilotAccessRequestSchema } from "../src/lib/pilot-access.ts";
import { ACCESS_LIMITS } from "../src/lib/access-limit.ts";

test("normalizes the email and retains only the three required request values", () => {
  assert.deepEqual(pilotAccessRequestSchema.parse({ name: " Ana ", shop: " Loja Azul ", email: " ANA@example.test " }),
    { name: "Ana", shop: "Loja Azul", email: "ana@example.test" });
  for (const extra of [{ role: "admin" }, { owner_id: "unrelated" }, { password: "unnecessary" }, { invited_at: "now" }]) {
    assert.equal(pilotAccessRequestSchema.safeParse({ name: "Ana", shop: "Loja Azul", email: "ana@example.test", ...extra }).success, false);
  }
});

test("rejects invalid intake and invitation confirmation inputs", () => {
  for (const row of [
    { name: "  ", shop: "Loja Azul", email: "ana@example.test" },
    { name: "Ana", shop: "x".repeat(101), email: "ana@example.test" },
    { name: "Ana", shop: "Loja Azul", email: "not-email" },
  ]) assert.equal(pilotAccessRequestSchema.safeParse(row).success, false);
  assert.equal(pilotAccessDecisionSchema.safeParse({ id: "wrong" }).success, false);
  assert.equal(pilotAccessDecisionSchema.safeParse({ id: "3f1c2397-39cc-4dec-9169-7e6a215353d8", email: "arbitrary@example.test" }).success, false);
  assert.ok(ACCESS_LIMITS.pilot_access.identity < ACCESS_LIMITS.pilot_access.global);
});
