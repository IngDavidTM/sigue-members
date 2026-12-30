import { createHmac } from "node:crypto";

import {
  cleanUtm,
  detectLocaleFromPath,
  extractReferrerHost,
  inferDeviceType,
  isBotUserAgent,
  normalizeTrackedPath,
  trackPayloadSchema,
} from "@/lib/analytics/track";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingFunction, isMissingRelation } from "@/lib/supabase/errors";

function isAllowedOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const allowedHosts = new Set<string>();
    const requestUrlHost = new URL(request.url).host.toLowerCase();
    if (requestUrlHost) allowedHosts.add(requestUrlHost);
    const hostHeader = request.headers.get("host")?.trim().toLowerCase();
    if (hostHeader) allowedHosts.add(hostHeader);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
    if (forwardedHost) allowedHosts.add(forwardedHost);
    if (process.env.NEXT_PUBLIC_SITE_URL) {
      try {
        allowedHosts.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).host.toLowerCase());
      } catch {
        // Ignore malformed optional env URL.
      }
    }
    return allowedHosts.has(originHost);
  } catch {
    return false;
  }
}

function getVisitorIp(request: Request): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
    "unknown"
  );
}

function dailyVisitorHash(ip: string, userAgent: string): string | null {
  const dedicated = process.env.FORM_RATE_LIMIT_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dedicated && !serviceKey) return null;

  const key = dedicated
    ? createHmac("sha256", dedicated).update("sigue:analytics-visitor:v1").digest()
    : createHmac("sha256", serviceKey!).update("sigue:analytics-visitor:v1").digest();

  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", key)
    .update(`${day}|${ip.slice(0, 128)}|${userAgent.slice(0, 200)}`)
    .digest("hex");
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return new Response(null, { status: 403 });
  }

  const userAgent = request.headers.get("user-agent") ?? "";
  if (isBotUserAgent(userAgent)) {
    return new Response(null, { status: 204 });
  }

  // Silently no-op when Supabase admin credentials are absent (e.g., local static previews).
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return new Response(null, { status: 204 });
  }

  const rawBody = await request.text().catch(() => "");
  if (!rawBody || rawBody.length > 1024) {
    return new Response(null, { status: 400 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return new Response(null, { status: 400 });
  }

  const parsed = trackPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return new Response(null, { status: 400 });
  }

  const path = normalizeTrackedPath(parsed.data.path);
  if (!path) {
    return new Response(null, { status: 204 });
  }

  const visitorHash = dailyVisitorHash(getVisitorIp(request), userAgent);
  if (!visitorHash) {
    return new Response(null, { status: 204 });
  }

  const requestHost = request.headers.get("host");
  const rawCountry =
    (request.headers.get("x-vercel-ip-country") ?? request.headers.get("cf-ipcountry"))
      ?.trim()
      .toUpperCase() ?? null;
  const country = rawCountry && /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== "XX" ? rawCountry : null;

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc("record_page_view", {
      p_path: path,
      p_locale: detectLocaleFromPath(path),
      p_referrer_host: extractReferrerHost(parsed.data.referrer, requestHost),
      p_utm_source: cleanUtm(parsed.data.utmSource, 60),
      p_utm_medium: cleanUtm(parsed.data.utmMedium, 60),
      p_utm_campaign: cleanUtm(parsed.data.utmCampaign, 80),
      p_device_type: inferDeviceType(parsed.data.viewportWidth, userAgent),
      p_country: country,
      p_visitor_hash: visitorHash,
      p_is_member: path === "/dashboard" || path.startsWith("/dashboard/"),
    });

    if (error && !isMissingFunction(error) && !isMissingRelation(error)) {
      console.error("Analytics record error:", error.code ?? error.message);
    }
  } catch {
    // Analytics must never interrupt the visitor's experience.
  }

  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}
