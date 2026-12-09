/** Portal references must never turn preview data into an arbitrary phishing link. */
export function portalActionUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["lavaflow.dev", "www.lavaflow.dev"].includes(url.hostname))
      return undefined;
    if (url.username || url.password || url.port) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

/** Missing data must not produce an apparently valid access credential. */
export function portalPin(value: unknown): string | undefined {
  return typeof value === "string" && /^\d{4}(?:\d{2})?$/.test(value) ? value : undefined;
}
