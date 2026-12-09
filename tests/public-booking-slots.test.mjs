import test from 'node:test';
import assert from 'node:assert/strict';
import { publicBookingSlots, defaultPublicSchedule } from '../src/lib/public-booking-slots.ts';
const now = new Date('2026-12-08T13:05:00Z');
test('horários do dia respeitam o fuso do estabelecimento e a antecedência de 15 minutos', () => {
  const result = publicBookingSlots('2026-12-08',defaultPublicSchedule,now);
  assert.equal(result.localTime,'10:05');
  assert.equal(result.times[0],'10:30');
  assert.equal(result.times.at(-1),'17:30');
});
test('dias fechados, passados e datas inválidas não são oferecidos', () => {
  for (const date of ['2026-12-06','2026-12-07','2026-12-13','2027-02-29','2026-12-01?']) {
    assert.deepEqual(publicBookingSlots(date,defaultPublicSchedule,now).times,[]);
  }
});
test('respeita o intervalo configurado e rejeita agenda inválida', () => {
  const schedule={...defaultPublicSchedule,hora_inicio:'09:15:00',hora_fim:'10:00:00',intervalo_min:20};
  assert.deepEqual(publicBookingSlots('2026-12-09',schedule,now).times,['09:15','09:35','09:55']);
  assert.deepEqual(publicBookingSlots('2026-12-09',{...schedule,intervalo_min:0},now).times,[]);
  assert.deepEqual(publicBookingSlots('2026-12-09',{...schedule,capacidade_simultanea:0},now).times,[]);
});
