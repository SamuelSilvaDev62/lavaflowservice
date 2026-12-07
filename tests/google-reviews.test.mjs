import test from 'node:test';
import assert from 'node:assert/strict';
import { appendGoogleReviewInvitation, isGoogleReference } from '../src/lib/google-reviews.ts';

test('somente links HTTPS do Google são aceitos', () => {
  assert.equal(isGoogleReference('https://g.page/r/teste/review'), true);
  assert.equal(isGoogleReference('https://google.com.evil.example'), false);
  assert.equal(isGoogleReference('http://google.com/maps'), false);
});

test('aviso manual preserva a mensagem e só acrescenta um convite com link válido', () => {
  const original = 'Seu veículo está pronto para retirada!';
  const link = 'https://g.page/r/lava-exemplo/review';
  const withInvite = appendGoogleReviewInvitation(original, ` ${link} `);
  assert.equal(withInvite, `${original}\n\nSe quiser contar como foi sua experiência, avalie a gente no Google: ${link}`);
  for (const invalid of [null, '', '   ', 'http://g.page/r/id/review', 'https://google.com.example.com/']) {
    assert.equal(appendGoogleReviewInvitation(original, invalid), original);
  }
  assert.doesNotMatch(withInvite, /5 estrelas|desconto/i);
  assert.equal(appendGoogleReviewInvitation(withInvite, link), withInvite);
});
