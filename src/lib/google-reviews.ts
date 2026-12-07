export function isGoogleReference(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (host === "google.com" ||
        host.endsWith(".google.com") ||
        host === "google.com.br" ||
        host.endsWith(".google.com.br") ||
        host === "g.page" ||
        host === "maps.app.goo.gl" ||
        (host === "goo.gl" && url.pathname.startsWith("/maps")))
    );
  } catch {
    return false;
  }
}

export function appendGoogleReviewInvitation(message: string, reviewUrl?: string | null): string {
  const link = reviewUrl?.trim();
  if (!link || !isGoogleReference(link) || message.includes(link)) return message;
  return `${message.trimEnd()}\n\nSe quiser contar como foi sua experiência, avalie a gente no Google: ${link}`;
}
