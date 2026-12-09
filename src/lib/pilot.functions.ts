import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveOwnerScope } from "./entitlements.server";
import { bookingLinkProblems, readinessSteps, LINK_COPIED_STEP, surveyDue } from "./pilot";
import { loadReadiness } from "./pilot.server";

export const getPilotReadiness = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { ownerId } = await resolveOwnerScope(context.supabase, context.userId);
    const { input } = await loadReadiness(context.supabase, ownerId);
    return { steps: readinessSteps(input), linkProblems: bookingLinkProblems(input), slug: input.empresa?.public_alias ?? input.empresa?.slug ?? null };
  });

export const markBookingLinkCopied = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { ownerId } = await resolveOwnerScope(context.supabase, context.userId);
    const { data, error } = await context.supabase.from("empresa").select("onboarding_completed_steps").eq("owner_id", ownerId).maybeSingle();
    if (error || !data) throw new Error("Não foi possível registrar.");
    const steps = new Set<string>((data.onboarding_completed_steps ?? []) as string[]);
    if (steps.has(LINK_COPIED_STEP)) return { ok: true };
    steps.add(LINK_COPIED_STEP);
    const { error: upd } = await context.supabase.from("empresa").update({ onboarding_completed_steps: Array.from(steps) }).eq("owner_id", ownerId);
    if (upd) throw new Error("Somente o proprietário ou administrador pode concluir esta etapa.");
    return { ok: true };
  });

const feedbackSchema = z.object({
  kind: z.enum(["problema", "sugestao", "pesquisa"]),
  route: z.string().max(200).default(""),
  message: z.string().max(2000).default(""),
  score: z.number().int().min(0).max(10).optional(),
}).refine((d) => (d.kind === "pesquisa" ? d.score !== undefined : d.message.trim().length >= 3), { message: "Escreva ao menos 3 caracteres." });

export const submitPilotFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => feedbackSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { ownerId } = await resolveOwnerScope(context.supabase, context.userId);
    const { error } = await context.supabase.from("pilot_feedback").insert({
      owner_id: ownerId, user_id: context.userId, kind: data.kind,
      route: data.route.split("?")[0] ?? "", message: data.message.trim(), score: data.score ?? null,
    });
    if (error) throw new Error("Não foi possível enviar. Tente novamente.");
    return { ok: true };
  });

export const getPilotSurveyState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { ownerId, role } = await resolveOwnerScope(context.supabase, context.userId);
    if (role !== "owner" && role !== "admin") return { due: false };
    const [emp, ans] = await Promise.all([
      context.supabase.from("empresa").select("created_at").eq("owner_id", ownerId).maybeSingle(),
      context.supabase.from("pilot_feedback").select("created_at").eq("owner_id", ownerId).eq("user_id", context.userId).eq("kind", "pesquisa").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (emp.error || ans.error) return { due: false };
    return { due: surveyDue(ans.data?.created_at ?? emp.data?.created_at ?? null), storageKey: `pilot-survey:${ownerId}:${context.userId}` };
  });

export const getPilotAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadPilotAdmin } = await import("./pilot-admin.server");
    return loadPilotAdmin(supabaseAdmin, context.userId);
  });
