const PUBLIC_ORIGIN = "https://lavaflow.dev";

/** Team links identify the shop only, never a PIN, token or employee. */
export function getTeamPortalLinks(slug: string | null | undefined) {
  if (!slug || !/^[A-Za-z0-9_-]{1,120}$/.test(slug)) return null;
  const path = `/equipe/${encodeURIComponent(slug)}`;
  return { path, shareUrl: `${PUBLIC_ORIGIN}${path}`, label: `lavaflow.dev${path}` };
}
