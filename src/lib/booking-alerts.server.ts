import { sendBookingWebPush } from "./booking-alert-transport.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { bookingAlertPayload, isWebPushEndpoint } from "./booking-alerts";

type Booking = { id: string; data_agendada: string; hora_agendada: string; status: string };

export function bookingAlertPilotStart(ownerId: string): string | null {
  const owners = (process.env.PUSH_PILOT_OWNER_IDS ?? "").split(",").map((id) => id.trim());
  const startedAt = Date.parse(process.env.PUSH_PILOT_STARTED_AT ?? "");
  if (!owners.includes(ownerId) || !Number.isFinite(startedAt) || startedAt > Date.now())
    return null;
  return new Date(startedAt).toISOString();
}

export function bookingAlertVapid() {
  const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY;
  if (
    !publicKey ||
    !privateKey ||
    !/^[A-Za-z0-9_-]{87}$/.test(publicKey) ||
    !/^[A-Za-z0-9_-]{43}$/.test(privateKey)
  )
    return null;
  return { subject: "https://lavaflow.dev", publicKey, privateKey };
}

// Only called after a public reservation has actually been committed.
export async function notifyOwnerOfPublicBooking(ownerId: string, booking: Booking) {
  const vapid = bookingAlertVapid();
  if (!bookingAlertPilotStart(ownerId) || !vapid) return;
  const databaseDeadline = AbortSignal.timeout(2500);
  const { data: devices, error } = await supabaseAdmin
    .from("booking_push_devices")
    .select("endpoint, p256dh, auth_secret")
    .eq("owner_id", ownerId)
    .gte("updated_at", new Date(Date.now() - 30 * 86400_000).toISOString())
    .order("updated_at", { ascending: false })
    .limit(5)
    .abortSignal(databaseDeadline);
  if (error || !devices?.length) return;

  // Exactly one attempt per reservation: retries do not send the same push again.
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("booking_alert_receipts")
    .upsert(
      { owner_id: ownerId, agendamento_id: booking.id },
      { onConflict: "agendamento_id", ignoreDuplicates: true },
    )
    .select("agendamento_id")
    .abortSignal(databaseDeadline)
    .maybeSingle();
  if (claimError || !claimed) return;
  const data = JSON.stringify(bookingAlertPayload(booking));
  await Promise.allSettled(
    devices.map(async (device) => {
      if (!isWebPushEndpoint(device.endpoint)) return;
      const result = await sendBookingWebPush(
        data,
        {
          endpoint: device.endpoint,
          expirationTime: null,
          keys: { p256dh: device.p256dh, auth: device.auth_secret },
        },
        vapid,
      );
      if (result.outcome !== "accepted") {
        console.warn("[booking-push]", result.outcome, "status" in result ? result.status : "");
      }
      if (result.outcome === "provider-error" && (result.status === 404 || result.status === 410)) {
        await supabaseAdmin
          .from("booking_push_devices")
          .delete()
          .eq("owner_id", ownerId)
          .eq("endpoint", device.endpoint)
          .abortSignal(AbortSignal.timeout(1500));
      }
    }),
  );
}
