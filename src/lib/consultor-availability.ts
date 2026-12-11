export function consultorAvailability({
  canReadSettings,
  aiEnabled,
  gatewayConfigured,
}: {
  canReadSettings: boolean;
  aiEnabled?: boolean | null;
  gatewayConfigured: boolean;
}) {
  if (!canReadSettings) return "settings_unavailable";
  if (aiEnabled !== true) return "consent_required";
  if (!gatewayConfigured) return "gateway_unconfigured";
  return "ready";
}
