import test from "node:test";
import { dateBr } from "../src/lib/format.ts";
import { appointmentForecast } from "../src/lib/dashboard-metrics.ts";
import assert from "node:assert/strict";
import {
  priceForSize,
  generateShowcase,
  cleanDetails,
  serviceQuestions,
} from "../src/lib/service-showcase.ts";

test("a varying price needs a size, missing overrides use the catalog, and zero is a real price", () => {
  const prices = { preco_padrao: 80, preco_pequeno: 0, preco_grande: 125 };
  assert.equal(priceForSize(prices, null), null);
  assert.equal(priceForSize(prices, "pequeno"), 0);
  assert.equal(priceForSize(prices, "medio"), 80);
  assert.equal(priceForSize(prices, "grande"), 125);
  assert.equal(priceForSize({ preco_padrao: 65 }, null), 65);
  assert.equal(priceForSize({ preco_padrao: null }, null), null);
  assert.equal(
    priceForSize({ preco_padrao: 70, preco_pequeno: 90, preco_medio: 90, preco_grande: 90 }, null),
    90,
  );
});

test("rules use confirmed facts only, distinguish extra and unavailable, and cap FAQs", () => {
  const answers = [
    { item: "Aspiração", estado: "incluso" },
    { item: "Rodas", estado: "incluso" },
    { item: "Bancos", estado: "extra" },
    { item: "Teto", estado: "indisponivel" },
    { item: "Polimento", estado: "desconhecido" },
  ];
  const { descricao, vitrine_detalhes } = generateShowcase(answers);
  assert.equal(descricao, "Inclui aspiração e rodas.");
  assert.deepEqual(vitrine_detalhes.inclusos, ["Aspiração", "Rodas"]);
  assert.deepEqual(vitrine_detalhes.extras, ["Bancos"]);
  assert.equal(vitrine_detalhes.duvidas.length, 3);
  assert.match(
    vitrine_detalhes.duvidas.find((f) => f.pergunta.includes("teto")).resposta,
    /não oferece/,
  );
  assert.doesNotMatch(JSON.stringify(vitrine_detalhes), /polimento/i);
  assert.deepEqual(generateShowcase([answers[4]]), {
    descricao: "",
    vitrine_detalhes: { inclusos: [], extras: [], duvidas: [] },
  });
});

test("detailed wash, upholstery and generic templates stay editable without pre-confirmed answers", () => {
  assert.ok(serviceQuestions("Lavagem detalhada", "").includes("Limpeza dos cantos das portas"));
  assert.ok(serviceQuestions("Higienização interna", "").includes("Limpeza dos tecidos"));
  assert.notDeepEqual(
    serviceQuestions("Tratamento especial", ""),
    serviceQuestions("", "Polimento"),
  );
  assert.deepEqual(
    generateShowcase([{ item: "Porta-malas", estado: "extra" }]).vitrine_detalhes.extras,
    ["Porta-malas"],
  );
  assert.deepEqual(
    cleanDetails({
      inclusos: ["", " A ", "A"],
      extras: ["  "],
      duvidas: [{ pergunta: "?", resposta: "" }],
    }),
    { inclusos: ["A"], extras: [], duvidas: [] },
  );
});

test("booking receipt and agenda keep the calendar date and accepted size price", () => {
  assert.equal(dateBr("2026-12-07"), "07/12/2026");
  assert.equal(
    appointmentForecast([
      { preco_reservado: 120, servicos: { preco_padrao: 80 } },
      { preco_reservado: 0, servicos: { preco_padrao: 80 } },
      { preco_reservado: null, servicos: { preco_padrao: 65 } },
    ]),
    185,
  );
});
