import { test, expect } from "bun:test";
import { readinessSteps, bookingLinkProblems, trialEndingNotice, surveyDue, stuckAt, LINK_COPIED_STEP } from "../src/lib/pilot.ts";
import { growthPriceMatches } from "../src/lib/plans.ts";

const ready = {
  empresa: { nome_fantasia: "Lava Teste", whatsapp: "11999990000", slug: "lava-teste" },
  servicosOnlineComPreco: 1,
  agenda: { dias_semana: [1, 2], capacidade_simultanea: 2, hora_inicio: "08:00", hora_fim: "18:00" },
  funcionariosAtivos: 1, linkCopiado: true, clientes: 1, ordens: 1,
};

test("checklist tem 7 etapas e conclui só com dados reais", () => {
  expect(readinessSteps(ready).length).toBe(7);
  expect(readinessSteps(ready).every((s) => s.done)).toBe(true);
  const vazio = readinessSteps({ ...ready, servicosOnlineComPreco: 0, agenda: null, funcionariosAtivos: 0, linkCopiado: false, clientes: 0, ordens: 0 });
  expect(vazio.filter((s) => s.done).length).toBe(0);
});

test("link só conta copiado quando a página pública consegue reservar", () => {
  const s = readinessSteps({ ...ready, servicosOnlineComPreco: 0 });
  expect(s.find((x) => x.id === "link").done).toBe(false);
  expect(bookingLinkProblems({ ...ready, servicosOnlineComPreco: 0 })).toContain("Nenhum serviço ativo, com preço e disponível online.");
  expect(bookingLinkProblems({ ...ready, agenda: null })).toEqual([]);
  expect(bookingLinkProblems({ ...ready, empresa: { ...ready.empresa, slug: null } }).length).toBe(1);
  expect(LINK_COPIED_STEP).toBe("link_agendamento_copiado");
});

test("aviso do teste aparece só nos últimos 2 dias", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  expect(trialEndingNotice("2026-12-10T11:00:00Z", true, now)).toEqual({ daysLeft: 2 });
  expect(trialEndingNotice("2026-12-11T12:00:00Z", true, now)).toBeNull();
  expect(trialEndingNotice("2026-12-07T12:00:00Z", true, now)).toBeNull();
  expect(trialEndingNotice("2026-12-09T12:00:00Z", false, now)).toBeNull();
});

test("pesquisa após 7 dias e uma única vez", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  expect(surveyDue("2026-12-01T12:00:00Z", false, now)).toBe(true);
  expect(surveyDue("2026-12-02T12:00:00Z", false, now)).toBe(false);
  expect(surveyDue("2026-11-01T12:00:00Z", true, now)).toBe(false);
});

test("funil indica onde o estabelecimento travou", () => {
  const base = { ownerId: "x", setupDone: 7, setupTotal: 7, firstBookingAt: "a", firstOrderAt: "b", publicBookings: 0, activeDaysLast7: 2 };
  expect(stuckAt({ ...base, setupDone: 3 })).toBe("Configuração");
  expect(stuckAt({ ...base, firstBookingAt: null })).toBe("Primeiro agendamento");
  expect(stuckAt({ ...base, firstOrderAt: null })).toBe("Primeira OS");
  expect(stuckAt({ ...base, activeDaysLast7: 0 })).toBe("Sem uso nesta semana");
  expect(stuckAt(base)).toBe("Em uso");
});

test("preço Growth precisa ser R$ 99 mensal em BRL e ativo", () => {
  const ok = { active: true, currency: "brl", unit_amount: 9900, recurring: { interval: "month" } };
  expect(growthPriceMatches(ok)).toBe(true);
  expect(growthPriceMatches({ ...ok, unit_amount: 17900 })).toBe(false);
  expect(growthPriceMatches({ ...ok, active: false })).toBe(false);
  expect(growthPriceMatches({ ...ok, recurring: { interval: "year" } })).toBe(false);
});
