export const BOOKING_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const BOOKING_ALERT_QUERY_KEY = ["owner-booking-alerts"] as const;

export function isWebPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    )
      return false;
    const { hostname, pathname } = url;
    if (hostname === "fcm.googleapis.com") return /^\/fcm\/send\/[^/]+$/.test(pathname);
    if (hostname === "web.push.apple.com" || /^[a-z0-9-]+\.push\.apple\.com$/.test(hostname)) {
      return /^\/[^/]+(\/[^/]+)*$/.test(pathname);
    }
    return false; // Pilot: Android Chrome and iPhone Home Screen only.
  } catch {
    return false;
  }
}

export function bookingAlertPayload(booking: {
  id: string;
  data_agendada: string;
  hora_agendada: string;
  status: string;
}) {
  return {
    type: "booking" as const,
    id: booking.id,
    date: booking.data_agendada,
    time: booking.hora_agendada.slice(0, 5),
    confirmed: booking.status === "confirmado",
  };
}
