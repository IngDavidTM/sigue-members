import assert from "node:assert/strict";
import test from "node:test";

import {
  aggregateAnalytics,
  csvCell,
  extractLeadContact,
  formatCountryName,
  formatPathLabel,
} from "../lib/analytics/leads";
import {
  cleanUtm,
  detectLocaleFromPath,
  extractReferrerHost,
  inferDeviceType,
  isBotUserAgent,
  normalizeTrackedPath,
} from "../lib/analytics/track";
import { formatDayMonth, safeHttpUrl, safeMailto } from "../lib/members/format";

test("normalizeTrackedPath strips query/hash, cleans slashes, and blocks internal routes", () => {
  assert.equal(normalizeTrackedPath("/es/blog/articulo-1/?utm_source=ig#top"), "/es/blog/articulo-1");
  assert.equal(normalizeTrackedPath("//dashboard///recursos/"), "/dashboard/recursos");
  assert.equal(normalizeTrackedPath("/"), "/");
  assert.equal(normalizeTrackedPath("/admin"), null);
  assert.equal(normalizeTrackedPath("/admin/analitica"), null);
  assert.equal(normalizeTrackedPath("/api/public/track"), null);
  assert.equal(normalizeTrackedPath("/auth/callback"), null);
  assert.equal(normalizeTrackedPath("/_next/static/chunk.js"), null);
  assert.equal(normalizeTrackedPath("/wp-content/uploads/test.jpg"), null);
  assert.equal(normalizeTrackedPath("https://evil.test/es"), null);
  assert.equal(normalizeTrackedPath("/es/<script>alert(1)</script>"), null);
});

test("bot detection, referrer host extraction, device classification, UTM cleaning, and locale detection", () => {
  assert.equal(isBotUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)"), true);
  assert.equal(isBotUserAgent("curl/8.5.0"), true);
  assert.equal(isBotUserAgent(""), true);
  assert.equal(
    isBotUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"),
    false,
  );

  assert.equal(extractReferrerHost("https://www.linkedin.com/feed/update/123", "siguenetwork.org"), "linkedin.com");
  assert.equal(extractReferrerHost("https://siguenetwork.org/es", "www.siguenetwork.org"), null);
  assert.equal(extractReferrerHost("http://localhost:3000/es", "siguenetwork.org"), null);
  assert.equal(extractReferrerHost("javascript:alert(1)", "siguenetwork.org"), null);

  assert.equal(inferDeviceType(375, ""), "mobile");
  assert.equal(inferDeviceType(768, ""), "tablet");
  assert.equal(inferDeviceType(1440, ""), "desktop");
  assert.equal(inferDeviceType(null, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile"), "mobile");
  assert.equal(inferDeviceType(null, "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "tablet");

  assert.equal(cleanUtm("  newsletter_2026!@# ", 60), "newsletter_2026");
  assert.equal(cleanUtm("", 60), null);

  assert.equal(detectLocaleFromPath("/es/miembros-sigue"), "es");
  assert.equal(detectLocaleFromPath("/en/blog/hello"), "en");
  assert.equal(detectLocaleFromPath("/dashboard/recursos"), null);
});

test("csvCell neutralizes formula injection including leading spaces and quotes", () => {
  assert.equal(csvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(csvCell("  +SUM(A1:A2)"), `"'  +SUM(A1:A2)"`);
  assert.equal(csvCell("-2+3"), `"'-2+3"`);
  assert.equal(csvCell("@evil"), `"'@evil"`);
  assert.equal(csvCell(`Fundación "Esperanza"`), `"Fundación ""Esperanza"""`);
});

test("extractLeadContact extracts structured Spanish/English lead fields and fallback emails", () => {
  const lead = extractLeadContact({
    nombre_completo: "María Fernanda López",
    correo: "maria@fundacionluz.org",
    telefono_whatsapp: "+593 99 123 4567",
    organizacion: "Fundación Luz",
    pais: "Ecuador",
  });
  assert.equal(lead.name, "María Fernanda López");
  assert.equal(lead.email, "maria@fundacionluz.org");
  assert.equal(lead.phone, "+593 99 123 4567");
  assert.equal(lead.organization, "Fundación Luz");
  assert.equal(lead.country, "Ecuador");

  const customEmail = extractLeadContact({ campo_personalizado: "equipo@aliados.org", mensaje: "Queremos colaborar" });
  assert.equal(customEmail.email, "equipo@aliados.org");
  assert.match(customEmail.summary, /equipo@aliados\.org/);
});

test("aggregateAnalytics computes views, deltas, funnels, and source_path lead conversion", () => {
  const now = new Date("2026-12-28T15:00:00Z");
  const summary = aggregateAnalytics({
    days: 7,
    now,
    prevViewsCount: 2,
    prevLeadsCount: 1,
    forms: [
      { id: "f1", name: "Membresía", slug: "membresia", status: "published" },
      { id: "f2", name: "Contacto", slug: "contacto", status: "published" },
    ],
    views: [
      {
        viewed_at: "2026-12-28T10:00:00Z",
        path: "/es/miembros-sigue",
        locale: "es",
        referrer_host: "linkedin.com",
        utm_source: "linkedin",
        utm_medium: "social",
        utm_campaign: "red_2027",
        device_type: "mobile",
        country: "EC",
        visitor_hash: "a".repeat(64),
        is_member: false,
      },
      {
        viewed_at: "2026-12-28T11:00:00Z",
        path: "/es/miembros-sigue",
        locale: "es",
        referrer_host: null,
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "desktop",
        country: "CO",
        visitor_hash: "b".repeat(64),
        is_member: false,
      },
      {
        viewed_at: "2026-12-27T12:00:00Z",
        path: "/dashboard/recursos",
        locale: null,
        referrer_host: null,
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "desktop",
        country: "EC",
        visitor_hash: "c".repeat(64),
        is_member: true,
      },
      {
        viewed_at: "2026-12-27T14:00:00Z",
        path: "/en/sigue-consulting",
        locale: "en",
        referrer_host: "google.com",
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        device_type: "tablet",
        country: "US",
        visitor_hash: "d".repeat(64),
        is_member: false,
      },
    ],
    submissions: [
      {
        id: "s1",
        form_id: "f1",
        locale: "es",
        status: "new",
        answers: { nombre: "Carlos", correo: "carlos@ong.org" },
        source_path: "/es/miembros-sigue",
        created_at: "2026-12-28T10:05:00Z",
      },
      {
        id: "s2",
        form_id: "f2",
        locale: "es",
        status: "read",
        answers: { email: "ana@aliados.org" },
        source_path: "/es/contacto",
        created_at: "2026-12-27T13:00:00Z",
      },
      {
        id: "s3",
        form_id: "f2",
        locale: "es",
        status: "spam",
        answers: { email: "spam@bot.test" },
        source_path: "/es/contacto",
        created_at: "2026-12-27T13:05:00Z",
      },
    ],
  });

  assert.equal(summary.totalViews, 4);
  assert.equal(summary.viewsDeltaPct, 100);
  assert.equal(summary.uniqueVisitors, 4);
  assert.equal(summary.publicViews, 3);
  assert.equal(summary.memberViews, 1);
  assert.equal(summary.totalLeads, 2);
  assert.equal(summary.newLeads, 1);
  assert.equal(summary.spamLeads, 1);
  assert.equal(summary.leadsDeltaPct, 100);
  assert.equal(summary.dailySeries.length, 7);
  assert.equal(summary.topPublicPages[0]?.path, "/es/miembros-sigue");
  assert.equal(summary.topMemberModules[0]?.path, "/dashboard/recursos");
  assert.equal(summary.topLeadSources[0]?.path, "/es/miembros-sigue");
  assert.equal(summary.topLeadSources[0]?.conversionPct, 50);
  assert.equal(summary.utmCampaigns[0]?.campaign, "red_2027");
  assert.equal(summary.countries[0]?.code, "EC");
  assert.equal(formatPathLabel("/es/miembros-sigue"), "Membresía SIGUE (ES)");
  assert.ok(formatCountryName("EC").length > 0);
});

test("safeHttpUrl, safeMailto, and formatDayMonth enforce safe schemes and locale formatting", () => {
  assert.equal(safeHttpUrl("https://siguenetwork.org/recursos"), "https://siguenetwork.org/recursos");
  assert.equal(safeHttpUrl("http://example.org"), "http://example.org/");
  assert.equal(safeHttpUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpUrl("data:text/html,<h1>x</h1>"), null);
  assert.equal(safeHttpUrl("not-a-url"), null);

  assert.equal(safeMailto("hola@siguenetwork.org"), "mailto:hola@siguenetwork.org");
  assert.equal(safeMailto("bad\r\ncc:evil@x.com"), null);
  assert.equal(safeMailto("invalid"), null);

  assert.deepEqual(formatDayMonth("2026-12-28T15:00:00Z", "es", "UTC"), { day: "28", month: "DIC" });
  assert.deepEqual(formatDayMonth("2026-12-28T15:00:00Z", "en", "UTC"), { day: "28", month: "DEC" });
  assert.deepEqual(formatDayMonth("2026-12-28T15:00:00Z", "es", "Invalid/Zone"), { day: "28", month: "DIC" });
});
