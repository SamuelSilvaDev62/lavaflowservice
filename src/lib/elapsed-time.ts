export function formatElapsedTime(reference: string | null | undefined, now = Date.now()): string {
  if (!reference) return "—";
  const start = Date.parse(reference);
  if (!Number.isFinite(start) || !Number.isFinite(now)) return "—";
  const minutes = Math.max(0, Math.floor((now - start) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return `${days}d${hours % 24 ? " " + hours % 24 + "h" : ""}`;
  return `${hours}h${minutes % 60 ? " " + minutes % 60 + "min" : ""}`;
}
