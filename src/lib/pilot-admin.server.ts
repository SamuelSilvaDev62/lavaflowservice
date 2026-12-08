import { readinessSteps, stuckAt } from "./pilot";
import { loadReadiness } from "./pilot.server";
import { checkGrowthPrice } from "./stripe.server";

const DAY = 86_400_000;

/** Painel interno: só administradores do LavaFlow; métricas só de admin_real_tenants (Demo excluída). */
export async function loadPilotAdmin(admin: any, userId: string) {
  const { data: me, error: meErr } = await admin.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (meErr) throw new Error("Não foi possível verificar o acesso.");
  if (!me) return { allowed: false as const };

  const { data: real, error } = await admin.from("admin_real_tenants").select("owner_id").limit(500);
  if (error) throw new Error("Não foi possível carregar os estabelecimentos.");
  const owners = ((real ?? []) as Array<{ owner_id: string }>).map((r) => r.owner_id);
  const since = new Date(Date.now() - 7 * DAY).toISOString();

  const tenants = await Promise.all(owners.map(async (ownerId) => {
    const [{ input }, emp, firstAg, firstOs, pub, recentAg, recentOs] = await Promise.all([
      loadReadiness(admin, ownerId),
      admin.from("empresa").select("nome_fantasia, created_at").eq("owner_id", ownerId).maybeSingle(),
      admin.from("agendamentos").select("created_at").eq("owner_id", ownerId).neq("origem", "demo").order("created_at").limit(1),
      admin.from("ordens_servico").select("created_at").eq("owner_id", ownerId).order("created_at").limit(1),
      admin.from("agendamentos").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).not("origem", "in", "(interno,demo)"),
      admin.from("agendamentos").select("created_at").eq("owner_id", ownerId).gte("created_at", since).limit(1000),
      admin.from("ordens_servico").select("created_at").eq("owner_id", ownerId).gte("created_at", since).limit(1000),
    ]);
    const steps = readinessSteps(input);
    const days = new Set<string>();
    for (const r of [...(recentAg.data ?? []), ...(recentOs.data ?? [])] as Array<{ created_at: string }>) days.add(r.created_at.slice(0, 10));
    const m = {
      ownerId,
      setupDone: steps.filter((s) => s.done).length,
      setupTotal: steps.length,
      firstBookingAt: (firstAg.data?.[0]?.created_at ?? null) as string | null,
      firstOrderAt: (firstOs.data?.[0]?.created_at ?? null) as string | null,
      publicBookings: pub.count ?? 0,
      activeDaysLast7: days.size,
    };
    return { ...m, nome: (emp.data?.nome_fantasia ?? "Sem nome") as string, createdAt: (emp.data?.created_at ?? null) as string | null, stuckAt: stuckAt(m) };
  }));

  const { data: fb } = await admin.from("pilot_feedback").select("id, owner_id, kind, route, message, score, created_at")
    .in("owner_id", owners.length ? owners : ["00000000-0000-0000-0000-000000000000"]).order("created_at", { ascending: false }).limit(50);
  const names = new Map(tenants.map((t) => [t.ownerId, t.nome]));
  const feedback = ((fb ?? []) as any[]).map((f) => ({ ...f, nome: names.get(f.owner_id) ?? "—" }));

  return { allowed: true as const, tenants, feedback, growthPrice: await checkGrowthPrice() };
}
