import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedAppRequest } from '../src/lib/request-body-limit.ts';
test('preserva bytes e cabeçalhos de uma mensagem válida', async () => {
  const input = new Request('https://example.invalid/api/public/stripe-webhook',{method:'POST',headers:{'stripe-signature':'fixture'},body:'{"olá":1}'});
  const result = await boundedAppRequest(input,40);
  assert.equal(result.headers.get('stripe-signature'),'fixture');
  assert.equal(await result.text(),'{"olá":1}');
});
test('limita o conteúdo real mesmo sem tamanho declarado', async () => {
  const input = new Request('https://example.invalid',{method:'POST',body:'0123456789'});
  assert.equal(await boundedAppRequest(input,9),null);
});
test('passa solicitações sem corpo sem alterá-las', async () => {
  const input = new Request('https://example.invalid');
  assert.equal(await boundedAppRequest(input),input);
});
