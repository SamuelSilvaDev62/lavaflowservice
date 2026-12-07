import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isGoogleReference } from "./google-reviews";

export const getCompanyReviewLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveOwnerScope, assertFeature } = await import("@/lib/entitlements.server");
    const { ownerId, role } = await resolveOwnerScope(context.supabase, context.userId);
    if (!["owner", "admin", "gerente"].includes(role))
      throw new Error("Sem permissão para consultar o link de avaliações.");
    await assertFeature(ownerId, "oportunidades");
    const { data, error } = await context.supabase
      .from("digital_presence")
      .select("review_url")
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível consultar o link de avaliações.");
    return { reviewUrl: data?.review_url ?? "" };
  });

export const saveCompanyReviewLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) =>
    z
      .object({
        reviewUrl: z.string().trim().max(500).refine(isGoogleReference, "Informe um link HTTPS do Google válido."),
      })
      .strict()
      .parse(value),
  )
  .handler(async ({ data, context }) => {
    const { resolveOwnerScope, assertFeature } = await import("@/lib/entitlements.server");
    const { ownerId, role } = await resolveOwnerScope(context.supabase, context.userId);
    if (!["owner", "admin", "gerente"].includes(role))
      throw new Error("Sem permissão para editar o link de avaliações.");
    await assertFeature(ownerId, "oportunidades");

    // Reuse existing storage; never replace the other fields in the historical row.
    const now = new Date().toISOString();
    const audit = { updated_by: context.userId, updated_at: now };
    const db = context.supabase;
    const initial = await db.from("digital_presence").upsert(
      { owner_id: ownerId, review_url: data.reviewUrl, ...audit },
      { onConflict: "owner_id", ignoreDuplicates: true },
    );
    if (initial.error) throw new Error("Não foi possível salvar o link de avaliações.");
    const patch = await db.from("digital_presence")
      .update({ review_url: data.reviewUrl, ...audit })
      .eq("owner_id", ownerId);
    if (patch.error) throw new Error("Não foi possível salvar o link de avaliações.");
    return { ok: true };
  });
