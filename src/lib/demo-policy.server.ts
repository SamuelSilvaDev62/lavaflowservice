import { fetchEntitlement } from "./entitlements.server.ts";
import { assertDemoActionAllowed } from "./demo-policy.ts";

/** Mandatory preflight for any future provider/queue/cron message delivery. */
export async function assertAutomaticMessagingAllowed(
  supabase: Parameters<typeof fetchEntitlement>[0],
  ownerId: string,
) {
  const entitlement = await fetchEntitlement(supabase, ownerId);
  assertDemoActionAllowed(entitlement.isDemo, "automatic_message");
}
