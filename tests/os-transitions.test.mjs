import test from "node:test";
import assert from "node:assert/strict";
import { canAdvanceWorkOrder, WORK_ORDER_STAGES } from "../src/lib/os-transitions.ts";

test("a OS só avança sem pular o início da lavagem e permite repetir uma atualização", () => {
  for (let i = 0; i < WORK_ORDER_STAGES.length; i++) {
    for (let j = i; j < WORK_ORDER_STAGES.length; j++) {
      assert.equal(canAdvanceWorkOrder(WORK_ORDER_STAGES[i], WORK_ORDER_STAGES[j]), i !== 0 || j <= 1);
    }
  }
});

test("não permite retrocesso nem reabrir OS entregue", () => {
  for (let i = 1; i < WORK_ORDER_STAGES.length; i++) {
    for (let j = 0; j < i; j++) {
      assert.equal(canAdvanceWorkOrder(WORK_ORDER_STAGES[i], WORK_ORDER_STAGES[j]), false);
    }
  }
});

test("estados inexistentes são rejeitados", () => {
  assert.equal(canAdvanceWorkOrder("entregue", "cancelado"), false);
  assert.equal(canAdvanceWorkOrder("cancelado", "entregue"), false);
});

test("ordem aguardando não pode pular para finalização, pronto ou entregue", () => {
  for (const status of ["finalizacao", "pronto", "entregue"]) {
    assert.equal(canAdvanceWorkOrder("aguardando", status), false);
  }
});
