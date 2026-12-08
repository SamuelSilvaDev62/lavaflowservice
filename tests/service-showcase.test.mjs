import test from "node:test";
import { dateBr } from "../src/lib/format.ts";
import { appointmentForecast } from "../src/lib/dashboard-metrics.ts";
import assert from "node:assert/strict";
import {
  priceForSize,
  applyItems,
  cleanShowcase,
  editableItems,
  newService,
  prepareEditorForm,
  cleanDetails,
  serviceTemplate,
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

test("the service type suggests useful defaults without committing extras, price or duration", () => {
  const wash = serviceTemplate("Lavagem Simples", "Lavagem");
  const polish = serviceTemplate("Polimento", "Lavagem");
  assert.deepEqual(
    polish.items.filter((item) => item.estado === "incluso"),
    [{ item: "Polimento da pintura", estado: "incluso" }],
  );
  assert.ok(!polish.items.some((item) => /banco/i.test(item.item)));
  assert.match(polish.faq.resposta, /não corrige amassados/);
  assert.equal(wash.faq, null);
  assert.ok(
    wash.items.some(
      (item) => item.item === "Higienização dos bancos" && item.estado === "desconhecido",
    ),
  );
  assert.equal(serviceTemplate("Lavagem de bancos", "Lavagem").items[0].item, "Limpeza dos bancos");
  assert.equal(serviceTemplate("Lavagem de motor", "Lavagem").items.length, 0);
  assert.equal(serviceTemplate("Tratamento especial", "").items.length, 0);
  assert.deepEqual(applyItems(wash.items, cleanDetails(null)).vitrine_detalhes, {
    inclusos: ["Lavagem externa"],
    extras: [],
    duvidas: [],
  });
});

test("confirmed items round-trip through the same list; preserve manual copy, limits and prices", () => {
  const form = {
    ...newService(),
    nome: "Lavagem simples",
    descricao: "Para a rotina.",
    preco_padrao: 65,
    preco_grande: 80,
    tempo_estimado_min: 30,
  };
  const details = {
    inclusos: [],
    extras: [],
    duvidas: [
      {
        pergunta: "Quando devo escolher uma lavagem detalhada?",
        resposta: "Quando há sujeira nos cantos.",
      },
    ],
  };
  const choices = [
    { item: "Aspiração", estado: "incluso" },
    { item: "Rodas", estado: "incluso" },
    { item: "Bancos", estado: "extra" },
    { item: "Teto", estado: "indisponivel" },
    { item: "Porta-malas", estado: "desconhecido" },
  ];
  const saved = { ...form, ...applyItems(choices, details) };
  assert.deepEqual(editableItems(saved), choices);
  assert.deepEqual(prepareEditorForm(saved), saved);
  assert.deepEqual(saved.vitrine_detalhes, {
    ...details,
    inclusos: ["Aspiração", "Rodas"],
    extras: ["Bancos"],
  });
  assert.equal(saved.preco_padrao, 65);
  assert.equal(saved.tempo_estimado_min, 30);
});

test("legacy repeated FAQs disappear without dropping richer answers or old draft choices", () => {
  const form = {
    ...newService(),
    nome: "Lavagem simples",
    descricao: "Inclui aspiração e rodas.",
    respostas: [
      { item: "Aspiração", estado: "extra" },
      { item: "polimento", estado: "desconhecido" },
    ],
    sugestao_pendente: true,
    vitrine_detalhes: {
      inclusos: ["Aspiração", "Rodas"],
      extras: ["Cantos das portas"],
      duvidas: [
        {
          pergunta: "O serviço inclui limpeza dos cantos das portas?",
          resposta: "É cobrado à parte.",
        },
        { pergunta: "O serviço inclui aspiração?", resposta: "Sim. Faz parte do serviço." },
        {
          pergunta: "O serviço inclui cera?",
          resposta: "Sim, mas somente com avaliação da pintura.",
        },
      ],
    },
  };
  const rendered = cleanShowcase(form);
  assert.equal(rendered.description, "Para manter o carro limpo no dia a dia.");
  assert.deepEqual(rendered.details.duvidas, [form.vitrine_detalhes.duvidas[2]]);
  const edit = prepareEditorForm(form);
  assert.deepEqual(edit.vitrine_detalhes.inclusos, ["Rodas"]);
  assert.deepEqual(edit.vitrine_detalhes.extras, ["Aspiração", "Cantos das portas"]);
  assert.equal(edit.sugestao_pendente, false);
  assert.deepEqual(edit.respostas, [form.respostas[1]]);
  assert.equal(form.descricao, "Inclui aspiração e rodas.");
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
