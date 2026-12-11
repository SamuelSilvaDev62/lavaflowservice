import { buildPushPayload } from "@block65/webcrypto-web-push";

export async function sendBookingWebPush(
  data: string,
  subscription: Parameters<typeof buildPushPayload>[1],
  vapid: Parameters<typeof buildPushPayload>[2],
  send: typeof fetch = fetch,
): Promise<
  | { outcome: "accepted" | "redirect" | "provider-error"; status: number }
  | { outcome: "payload-error" | "timeout" | "network-error" }
> {
  let request: Awaited<ReturnType<typeof buildPushPayload>>;
  try {
    request = await buildPushPayload({ data, options: { ttl: 1800, urgency: "high" } }, subscription, vapid);
  } catch {
    return { outcome: "payload-error" };
  }

  // The preview runtime rejects redirect: "error". Never follow a redirect:
  // credentials and encrypted content must only go to the validated provider.
  const signal = AbortSignal.timeout(2500);
  try {
    const response = await send(subscription.endpoint, { ...request, signal, redirect: "manual" });
    void response.body?.cancel().catch(() => {});
    if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
      return { outcome: "redirect", status: response.status };
    }
    return { outcome: response.ok ? "accepted" : "provider-error", status: response.status };
  } catch {
    return { outcome: signal.aborted ? "timeout" : "network-error" };
  }
}
