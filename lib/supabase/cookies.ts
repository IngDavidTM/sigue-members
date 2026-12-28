import type { CookieOptions } from "@supabase/ssr";

/**
 * Determine whether auth/preference cookies should carry the Secure attribute.
 * Always true on HTTPS deployments (Vercel or an https:// site URL); stays false
 * only on plain-HTTP local development/test servers so cookies still round-trip.
 */
export function isSecureCookieContext(): boolean {
  if (process.env.VERCEL === "1") return true;
  if (process.env.NODE_ENV !== "production") return false;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  return !siteUrl || siteUrl.startsWith("https://");
}

/**
 * Enforce hardened cookie attributes for Supabase server-side auth sessions.
 * No browser-side Supabase client is used in this app, so HttpOnly can safely
 * be forced on to keep session tokens inaccessible to JavaScript (XSS).
 */
export function hardenAuthCookieOptions(options?: CookieOptions): CookieOptions {
  return {
    ...options,
    httpOnly: true,
    sameSite: "lax",
    path: options?.path ?? "/",
    secure: isSecureCookieContext(),
  };
}
