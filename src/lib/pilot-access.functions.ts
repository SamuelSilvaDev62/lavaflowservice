import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pilotAccessDecisionSchema, pilotAccessRequestSchema } from "./pilot-access";

export const requestPilotAccess = createServerFn({ method: "POST" })
  .inputValidator((value) => pilotAccessRequestSchema.parse(value))
  .handler(async ({ data }) => {
    const { enforceAccessLimit } = await import("./access-limit.server");
    await enforceAccessLimit("pilot_access");
    await enforceAccessLimit("pilot_access", { tenant: "intake", identity: data.email });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Repeated requests never reveal account existence or overwrite an operator's decision.
    const { error } = await supabaseAdmin.from("pilot_access_requests").upsert(
      { email: data.email, name: data.name, shop: data.shop },
      { onConflict: "email", ignoreDuplicates: true },
    );
    if (error) throw new Error("Não foi possível enviar sua solicitação agora. Tente novamente.");
    return { ok: true };
  });

async function platformOperator(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("platform_admins")
    .select("user_id").eq("user_id", userId).maybeSingle();
  if (error || !data) throw new Error("Esta ação é restrita à equipe do LavaFlow.");
  return supabaseAdmin;
}

export const listPilotAccessRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await platformOperator(context.userId);
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const { data, error } = await admin.from("pilot_access_requests")
      .select("id, email, name, shop, created_at")
      .is("invited_at", null).order("created_at").limit(50);
    if (error) throw new Error("Não foi possível carregar as solicitações.");
    return data;
  });

export const markPilotInviteSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => pilotAccessDecisionSchema.parse(value))
  .handler(async ({ data, context }) => {
    const admin = await platformOperator(context.userId);
    const { error } = await admin.from("pilot_access_requests")
      .update({ invited_at: new Date().toISOString(), invited_by: context.userId })
      .eq("id", data.id).is("invited_at", null);
    if (error) throw new Error("Não foi possível registrar o envio do convite.");
    // This action records an operator's manual confirmation; it never sends mail or creates an account.
    return { ok: true };
  });
