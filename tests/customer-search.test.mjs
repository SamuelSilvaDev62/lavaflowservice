import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCustomerSearchQuery } from "../src/lib/customer-search.ts";

test("normaliza nome com acentos e espaços repetidos", () => {
  assert.deepEqual(normalizeCustomerSearchQuery("  João   da Silva  "), {
    query: "João da Silva",
    digits: "",
  });
});

test("normaliza telefone removendo pontuação e preserva dígitos", () => {
  assert.deepEqual(normalizeCustomerSearchQuery("(11) 90000-0123"), {
    query: "11 90000-0123",
    digits: "11900000123",
  });
});

test("remove caracteres que poderiam alterar a sintaxe do filtro", () => {
  assert.deepEqual(normalizeCustomerSearchQuery("Ana, (Silva)%_"), {
    query: "Ana Silva",
    digits: "",
  });
});
