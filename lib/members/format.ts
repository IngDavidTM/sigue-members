import type { MemberLocale } from "./recordings";

/**
 * Defense-in-depth URL guard for member-provided external links.
 * Accepts only http:// and https:// URLs so javascript: or data: URIs
 * can never be rendered in anchor href attributes.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates and builds a safe mailto: URI without parameter injection characters.
 */
export function safeMailto(email: string | null | undefined): string | null {
  if (!email) return null;
  const trimmed = email.trim();
  if (!/^[^\s@?&#/\\<>"]+@[^\s@?&#/\\<>"]+\.[^\s@?&#/\\<>"]{2,}$/.test(trimmed)) return null;
  const [local, domain] = trimmed.split("@");
  if (!local || !domain) return null;
  return `mailto:${encodeURIComponent(local)}@${encodeURIComponent(domain)}`;
}

/** Formats an ISO timestamp into a 2-digit day and short uppercase month for calendar badges. */
export function formatDayMonth(iso: string, locale: MemberLocale, timezone = "UTC") {
  const date = new Date(iso);
  let safeTz = timezone || "UTC";
  try {
    new Intl.DateTimeFormat(locale, { timeZone: safeTz });
  } catch {
    safeTz = "UTC";
  }
  const day = new Intl.DateTimeFormat(locale, { day: "2-digit", timeZone: safeTz }).format(date);
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: safeTz })
    .format(date)
    .replace(".", "")
    .toUpperCase();
  return { day, month };
}
