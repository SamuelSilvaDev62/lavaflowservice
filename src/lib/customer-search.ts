export function normalizeCustomerSearchQuery(value: string) {
  const query = value.trim().replace(/[^\\p{L}\\p{N}\\s.+-]/gu, " ").replace(/\\s+/g, " ");
  const digits = query.replace(/\\D/g, "");
  return { query, digits };
}
