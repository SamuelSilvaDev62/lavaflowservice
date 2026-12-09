export const PUBLIC_BOOKING_TZ = "America/Sao_Paulo";
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: PUBLIC_BOOKING_TZ, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

type Schedule = {
  hora_inicio: string; hora_fim: string; dias_semana: number[];
  intervalo_min: number; capacidade_simultanea: number;
};
export const defaultPublicSchedule: Schedule = {
  hora_inicio: "08:00", hora_fim: "18:00", dias_semana: [1, 2, 3, 4, 5, 6],
  intervalo_min: 30, capacidade_simultanea: 1,
};
function minutes(time: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(time)) return NaN;
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function publicBookingSlots(date: string, schedule: Schedule, now = new Date()) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map((part) => [part.type, part.value]));
  const today = [parts.year, parts.month, parts.day].join("-");
  const localTime = parts.hour + ":" + parts.minute;
  const result = { times: [] as string[], localTime: date === today ? localTime : null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return result;
  const day = new Date(date + "T12:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return result;
  const start = minutes(schedule.hora_inicio);
  const end = minutes(schedule.hora_fim);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end
    || !Number.isInteger(schedule.intervalo_min) || schedule.intervalo_min <= 0
    || !Number.isInteger(schedule.capacidade_simultanea) || schedule.capacidade_simultanea <= 0
    || !schedule.dias_semana?.includes(day.getUTCDay())) return result;

  const earliest = date === today ? minutes(localTime) + 15 : 0;
  for (let slot = start; slot < end; slot += schedule.intervalo_min) {
    if (slot < earliest) continue;
    result.times.push(String(Math.floor(slot / 60)).padStart(2, "0") + ":" + String(slot % 60).padStart(2, "0"));
  }
  return result;
}
