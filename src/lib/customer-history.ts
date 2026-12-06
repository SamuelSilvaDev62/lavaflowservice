export type CustomerOrder = { cliente_id: string; created_at: string; valor: number | null };
export type CustomerHistory = { ultima_os: string | null; ultima_visita: string | null; visitas: number; total_gasto: number };

export function addCustomerOrders(history: Map<string, CustomerHistory>, orders: CustomerOrder[], cutoff: string) {
  for (const order of orders) {
    const current = history.get(order.cliente_id) ?? { ultima_os: null, ultima_visita: null, visitas: 0, total_gasto: 0 };
    const date = Date.parse(order.created_at);
    if (!Number.isFinite(date)) continue;
    if (!current.ultima_os || date > Date.parse(current.ultima_os)) current.ultima_os = order.created_at;
    if (date >= Date.parse(cutoff)) {
      if (!current.ultima_visita || date > Date.parse(current.ultima_visita)) current.ultima_visita = order.created_at;
      current.visitas += 1;
      current.total_gasto += Number(order.valor ?? 0);
    }
    history.set(order.cliente_id, current);
  }
}
export function summarizeCustomerHistory(customers: Array<{ ultima_os: string | null; visitas: number; total_gasto: number }>) {
  const total = customers.length;
  const withOrders = customers.filter(c => !!c.ultima_os).length;
  const recent = customers.filter(c => c.visitas > 0).length;
  return { total, withOrders, withoutOrders: total - withOrders, recent, value90: customers.reduce((sum, c) => sum + Number(c.total_gasto ?? 0), 0) };
}
