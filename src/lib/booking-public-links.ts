const PUBLIC_ORIGIN = "https://lavaflow.dev";

export function getBookingPublicLinks(slug: string | null | undefined) {
  if (!slug || !/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const path = `/agenda/${encodeURIComponent(slug)}`;
  return { path, shareUrl: `${PUBLIC_ORIGIN}${path}` };
}
