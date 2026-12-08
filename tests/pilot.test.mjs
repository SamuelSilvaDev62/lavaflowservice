import test from "node:test";
import assert from "node:assert/strict";
import { readinessSteps, bookingLinkProblems, trialEndingNotice, surveyDue, stuckAt, LINK_COPIED_STEP } from "../src/lib/pilot.ts";
import { growthPriceMatches } from "../src/lib/plans.ts";

const ready = {
  empresa: { nome_fantasia: "Lava Teste", whatsapp: "11999990000", slug: "lava-teste" },
  servicosOnlineComPreco: 1,
  agenda: { dias_semana: [1, 2], capacidade_simultanea: 2, hora_inicio: "08:00", hora_fim: "18:00" },
  funcionariosAtivos: 1, linkCopiado: true, clientes: 1, ordens: 1,
};

test("checklist tem 7 etapas e conclui só com dados reais", () => {
  assert.equal(readinessSteps(ready).length, 7);
  assert.equal(readinessSteps(ready).every((s) => s.done), true);
  const vazio = readinessSteps({ ...ready, servicosOnlineComPreco: 0, agenda: null, funcionariosAtivos: 0, linkCopiado: false, clientes: 0, ordens: 0 });
  assert.equal(vazio.filter((s) => s.done).length, 0);
});

test("link só conta copiado quando a página pública consegue reservar", () => {
  const s = readinessSteps({ ...ready, servicosOnlineComPreco: 0 });
  assert.equal(s.find((x) => x.id === "link").done, false);
  assert.ok(bookingLinkProblems({ ...ready, servicosOnlineComPreco: 0 }).includes("Nenhum serviço ativo, com preço e disponível online."));
  assert.deepEqual(bookingLinkProblems({ ...ready, agenda: null }), []);
  assert.equal(bookingLinkProblems({ ...ready, empresa: { ...ready.empresa, slug: null } }).length, 1);
  assert.equal(LINK_COPIED_STEP, "link_agendamento_copiado");
});

test("aviso do teste aparece só nos últimos 2 dias", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  assert.deepEqual(trialEndingNotice("2026-12-10T11:00:00Z", true, now), { daysLeft: 2 });
  assert.equal(trialEndingNotice("2026-12-11T12:00:00Z", true, now), null);
  assert.equal(trialEndingNotice("2026-12-07T12:00:00Z", true, now), null);
  assert.equal(trialEndingNotice("2026-12-09T12:00:00Z", false, now), null);
});

test("pesquisa após 7 dias e uma única vez", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  assert.equal(surveyDue("2026-12-01T12:00:00Z", false, now), true);
  assert.equal(surveyDue("2026-12-02T12:00:00Z", false, now), false);
  assert.equal(surveyDue("2026-11-01T12:00:00Z", true, now), false);
});

test("funil indica onde o estabelecimento travou", () => {
  const base = { ownerId: "x", setupDone: 7, setupTotal: 7, firstBookingAt: "a", firstOrderAt: "b", publicBookings: 0, activeDaysLast7: 2 };
  assert.equal(stuckAt({ ...base, setupDone: 3 }), "Configuração");
  assert.equal(stuckAt({ ...base, firstBookingAt: null }), "Primeiro agendamento");
  assert.equal(stuckAt({ ...base, firstOrderAt: null }), "Primeira OS");
  assert.equal(stuckAt({ ...base, activeDaysLast7: 0 }), "Sem uso nesta semana");
  assert.equal(stuckAt(base), "Em uso");
});

test("preço Growth precisa ser R$ 99 mensal em BRL e ativo", () => {
  const ok = { active: true, currency: "brl", unit_amount: 9900, recurring: { interval: "month" } };
  assert.equal(growthPriceMatches(ok), true);
  assert.equal(growthPriceMatches({ ...ok, unit_amount: 17900 }), false);
  assert.equal(growthPriceMatches({ ...ok, active: false }), false);
  assert.equal(growthPriceMatches({ ...ok, recurring: { interval: "year" } }), false);
});
