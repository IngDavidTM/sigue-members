"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Lightweight, cookie-free, first-party page-view beacon.
 * Fires once per route change via sendBeacon (never blocks rendering or navigation)
 * and respects browser Do-Not-Track preferences.
 */
export function PageViewTracker() {
  const pathname = usePathname();
  const lastTrackedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname === lastTrackedRef.current) return;
    if (pathname.startsWith("/admin") || pathname.startsWith("/api")) return;
    if (typeof navigator !== "undefined" && navigator.doNotTrack === "1") return;

    lastTrackedRef.current = pathname;

    const params = new URLSearchParams(window.location.search);
    const body = JSON.stringify({
      path: pathname,
      referrer: document.referrer || null,
      utmSource: params.get("utm_source"),
      utmMedium: params.get("utm_medium"),
      utmCampaign: params.get("utm_campaign"),
      viewportWidth: window.innerWidth,
    });

    try {
      const blob = new Blob([body], { type: "application/json" });
      const sent = typeof navigator.sendBeacon === "function"
        ? navigator.sendBeacon("/api/public/track", blob)
        : false;
      if (!sent) {
        void fetch("/api/public/track", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
          keepalive: true,
        });
      }
    } catch {
      // Ignore network/privacy-extension errors silently.
    }
  }, [pathname]);

  return null;
}
