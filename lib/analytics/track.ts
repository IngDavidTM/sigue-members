import { z } from "zod";

const BOT_PATTERN =
  /\b(bot|crawl|crawler|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|discordbot|linkedinbot|pinterest|lighthouse|pagespeed|headlesschrome|pingdom|uptimerobot|curl|wget|python-requests|go-http-client|scrapy)\b/i;

const BLOCKED_PREFIXES = ["/admin", "/api", "/auth", "/_next", "/wp-content"];

export const trackPayloadSchema = z.object({
  path: z.string().min(1).max(240),
  referrer: z.string().max(400).optional().nullable(),
  utmSource: z.string().max(60).optional().nullable(),
  utmMedium: z.string().max(60).optional().nullable(),
  utmCampaign: z.string().max(80).optional().nullable(),
  viewportWidth: z.number().int().min(0).max(10000).optional().nullable(),
});

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.trim().length < 8) return true;
  return BOT_PATTERN.test(userAgent);
}

/**
 * Strips query/hash, collapses slashes, removes trailing slash, and rejects
 * admin/api/internal paths or paths with unsafe characters.
 */
export function normalizeTrackedPath(raw: string): string | null {
  const withoutQuery = raw.split(/[?#]/)[0] ?? "";
  let clean = withoutQuery.replace(/\/{2,}/g, "/").trim();
  if (!clean.startsWith("/")) return null;
  if (clean.length > 1 && clean.endsWith("/")) clean = clean.slice(0, -1);
  if (clean.length > 200) return null;
  if (!/^\/[a-zA-Z0-9/_-]{0,200}$/.test(clean)) return null;
  if (BLOCKED_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`))) {
    return null;
  }
  return clean;
}

/** Extracts only the external referrer hostname (drops self-referrals and query params). */
export function extractReferrerHost(referrer: string | null | undefined, ownHost: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const cleanOwn = ownHost?.toLowerCase().replace(/^www\./, "").split(":")[0] ?? "";
    if (!host || host === cleanOwn || host === "localhost" || host === "127.0.0.1") return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export function inferDeviceType(
  viewportWidth: number | null | undefined,
  userAgent: string | null | undefined,
): "desktop" | "mobile" | "tablet" {
  if (typeof viewportWidth === "number" && viewportWidth > 0) {
    if (viewportWidth < 640) return "mobile";
    if (viewportWidth < 1024) return "tablet";
    return "desktop";
  }
  if (userAgent) {
    if (/ipad|tablet/i.test(userAgent)) return "tablet";
    if (/mobile|android|iphone/i.test(userAgent)) return "mobile";
  }
  return "desktop";
}

export function cleanUtm(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/[^\w .-]/g, "").slice(0, max);
  return cleaned || null;
}

export function detectLocaleFromPath(path: string): "es" | "en" | null {
  if (path === "/es" || path.startsWith("/es/")) return "es";
  if (path === "/en" || path.startsWith("/en/")) return "en";
  return null;
}
