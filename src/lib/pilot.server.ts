import { LINK_COPIED_STEP, type ReadinessInput } from "./pilot";

export async function loadReadiness(supabase: any, ownerId: string) {
  const [emp, srv, ag, fun, cli, os] = await Promise.all([
    supabase.from("empresa").select("nome_fantasia, whatsapp, telefone, slug, public_alias, onboarding_completed_steps, created_at").eq("owner_id", ownerId).maybeSingle(),
    supabase.from("servicos").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("ativo", true).eq("disponivel_online", true).gt("preco_padrao", 0),
    supabase.from("agenda_config").select("dias_semana, capacidade_simultanea, hora_inicio, hora_fim").eq("owner_id", ownerId).maybeSingle(),
    supabase.from("funcionarios").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("ativo", true),
    supabase.from("clientes").select("id", { count: "exact", head: true }).eq("owner_id", ownerId),
    supabase.from("ordens_servico").select("id", { count: "exact", head: true }).eq("owner_id", ownerId),
  ]);
  for (const r of [emp, srv, ag, fun, cli, os]) if (r.error) throw new Error("Não foi possível verificar a configuração.");
  const input: ReadinessInput = {
    empresa: emp.data,
    servicosOnlineComPreco: srv.count ?? 0,
    agenda: ag.data,
    funcionariosAtivos: fun.count ?? 0,
    linkCopiado: ((emp.data?.onboarding_completed_steps ?? []) as string[]).includes(LINK_COPIED_STEP),
    clientes: cli.count ?? 0,
    ordens: os.count ?? 0,
  };
  return { input, createdAt: (emp.data?.created_at ?? null) as string | null };
}

