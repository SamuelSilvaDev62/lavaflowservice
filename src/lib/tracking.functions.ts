import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveOwnerScope } from "@/lib/entitlements.server";

export const consultarAcompanhamento = createServerFn({ method: "POST" })
  .validator((input: { slug: string; token: string }) => z.object({
    slug: z.string().max(80), token: z.string().max(128),
  }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    if (!/^[A-Za-z0-9_-]{43}$/.test(data.token)) return null;
    const { enforceAccessLimit } = await import("@/lib/access-limit.server");
    await enforceAccessLimit("tracking");
    const { createHash } = await import("node:crypto");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: state, error } = await supabaseAdmin.rpc("consultar_acompanhamento", {
      p_slug: data.slug, p_hash: createHash("sha256").update(data.token).digest("hex"),
    });
    if (error) throw new Error("Não foi possível atualizar o acompanhamento.");
    return state;
  });

export const revogarAcompanhamento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { ownerId, role } = await resolveOwnerScope(context.supabase, context.userId);
    if (!["owner","admin","gerente","atendente"].includes(role)) throw new Error("Sem permissão.");
    const { error } = await context.supabase.from("agendamentos")
      .update({ acompanhamento_hash: null, acompanhamento_expira_em: null })
      .eq("owner_id", ownerId).eq("id", data.id).select("id").single();
    if (error) throw new Error("Não foi possível desativar o link.");
    return { ok: true };
  });
