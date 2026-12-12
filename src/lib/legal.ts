/** Update together with the Supabase function and archive the previous terms. */
export const TERMS_VERSION = "2026-12-12-v1";

export function needsTermsAcceptance(createdAt: string, effectiveFrom?: string) {
  // No activation until the text, support channel and migration are approved.
  if (!effectiveFrom) return false;
  const since = Date.parse(effectiveFrom);
  const created = Date.parse(createdAt);
  return Number.isFinite(since) && Number.isFinite(created) && created >= since;
}

export function configuredEmail(value?: string) {
  const email = value?.trim();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

export const providerName = import.meta.env?.VITE_LAVAFLOW_PROVIDER_NAME?.trim() || undefined;
export const providerCnpj = import.meta.env?.VITE_LAVAFLOW_PROVIDER_CNPJ?.trim() || undefined;
export const privacyEmail = configuredEmail(import.meta.env?.VITE_LAVAFLOW_PRIVACY_EMAIL);
export const supportEmail = configuredEmail(import.meta.env?.VITE_LAVAFLOW_SUPPORT_EMAIL);

export const termsEffectiveFrom = providerName && privacyEmail && supportEmail
  ? import.meta.env?.VITE_LAVAFLOW_TERMS_EFFECTIVE_FROM
  : undefined;
