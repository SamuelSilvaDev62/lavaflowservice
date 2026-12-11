import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isWebPushEndpoint } from "./booking-alerts";

async function pilotOwner(context: { supabase: unknown; userId: string }) {
  const { resolveOwnerScope } = await import("./entitlements.server");
  const { bookingAlertPilotStart } = await import("./booking-alerts.server");
  // Fail closed before resolving other tenants or reading any private subscription.
  if (!bookingAlertPilotStart(context.userId)) return null;
  const { role, ownerId } = await resolveOwnerScope(context.supabase, context.userId);
  return role === "owner" && ownerId === context.userId ? ownerId : null;
}

const endpointSchema = z.string().min(16).max(2048).refine(isWebPushEndpoint);

export const getBookingAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ownerId = await pilotOwner(context);
    if (!ownerId) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { bookingAlertVapid, bookingAlertPilotStart } = await import("./booking-alerts.server");
    const { data, error } = await supabaseAdmin.rpc("get_unseen_booking_alerts", {
      p_owner: ownerId,
      p_since: bookingAlertPilotStart(ownerId)!,
    });
    if (error) throw new Error("Não foi possível atualizar os avisos da Agenda.");
    return {
      bookings: data ?? [],
      total: Number(data?.[0]?.total ?? 0),
      publicKey: bookingAlertVapid()?.publicKey ?? null,
    };
  });

export const saveBookingPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        endpoint: endpointSchema,
        p256dh: z.string().regex(/^B[A-Za-z0-9_-]{86}$/),
        auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const ownerId = await pilotOwner(context);
    if (!ownerId) throw new Error("Avisos indisponíveis para este estabelecimento.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { bookingAlertVapid } = await import("./booking-alerts.server");
    if (!bookingAlertVapid())
      throw new Error("O envio de notificações ainda não está configurado.");
    // An existing endpoint belongs to its first owner and is never reassigned by upsert.
    const { error: updateError } = await supabaseAdmin
      .from("booking_push_devices")
      .update({ p256dh: data.p256dh, auth_secret: data.auth, updated_at: new Date().toISOString() })
      .eq("endpoint", data.endpoint)
      .eq("owner_id", ownerId);
    if (updateError) throw new Error("Não foi possível registrar este aparelho.");
    const { error } = await supabaseAdmin
      .from("booking_push_devices")
      .upsert(
        { endpoint: data.endpoint, owner_id: ownerId, p256dh: data.p256dh, auth_secret: data.auth },
        { onConflict: "endpoint", ignoreDuplicates: true },
      );
    if (error) throw new Error("Não foi possível registrar este aparelho.");
    const registered = await supabaseAdmin
      .from("booking_push_devices")
      .select("owner_id")
      .eq("endpoint", data.endpoint)
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (!registered.data || registered.error)
      throw new Error("Reinstale as notificações neste aparelho.");
    return { ok: true };
  });

export const removeBookingPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ endpoint: endpointSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const ownerId = await pilotOwner(context);
    if (!ownerId) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("booking_push_devices")
      .delete()
      .eq("endpoint", data.endpoint)
      .eq("owner_id", ownerId);
    if (error) throw new Error("Não foi possível remover este aparelho.");
    return { ok: true };
  });

export const markBookingAlertSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const ownerId = await pilotOwner(context);
    if (!ownerId) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: booking } = await supabaseAdmin
      .from("agendamentos")
      .select("id")
      .eq("owner_id", ownerId)
      .eq("id", data.id)
      .in("origem", ["publico", "google"])
      .maybeSingle();
    if (!booking) return { ok: false };
    const { error } = await supabaseAdmin
      .from("booking_alert_receipts")
      .upsert(
        { owner_id: ownerId, agendamento_id: booking.id, seen_at: new Date().toISOString() },
        { onConflict: "agendamento_id" },
      );
    if (error) throw new Error("Não foi possível atualizar o aviso.");
    return { ok: true };
  });
