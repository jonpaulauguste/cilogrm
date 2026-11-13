/**
 * Where to send the user after login, from an untrusted `?next=` value.
 *
 * Only same-origin *paths* are allowed. Anything else ("https://evil.com",
 * "//evil.com", "/\\evil.com", "javascript:...") falls back to "/", which
 * prevents open-redirect phishing ("log in to cilogrm" → attacker site).
 */
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  try {
    const base = "https://cilogrm.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
