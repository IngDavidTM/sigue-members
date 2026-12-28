import type {
  DynamicFormRow,
  DynamicFormSubmissionRow,
  DynamicFormSubmissionStatus,
  Json,
  SitePageViewRow,
} from "@/types/supabase";

export type ExtractedLead = {
  name: string | null;
  email: string | null;
  phone: string | null;
  organization: string | null;
  country: string | null;
  summary: string;
};

export type TrackedViewSample = Pick<
  SitePageViewRow,
  | "viewed_at"
  | "path"
  | "locale"
  | "referrer_host"
  | "utm_source"
  | "utm_medium"
  | "utm_campaign"
  | "device_type"
  | "country"
  | "visitor_hash"
  | "is_member"
>;

export type LeadSubmissionSample = Pick<
  DynamicFormSubmissionRow,
  "id" | "form_id" | "locale" | "status" | "answers" | "source_path" | "created_at"
>;

export type FormMetaSample = Pick<DynamicFormRow, "id" | "name" | "slug" | "status">;

export type DailyPoint = {
  date: string;
  label: string;
  views: number;
  memberViews: number;
  leads: number;
};

export type PageMetric = {
  path: string;
  label: string;
  views: number;
  visitors: number;
  sharePct: number;
};

export type AnalyticsSummary = {
  days: number;
  totalViews: number;
  prevViewsCount: number;
  viewsDeltaPct: number | null;
  uniqueVisitors: number;
  publicViews: number;
  memberViews: number;
  totalLeads: number;
  newLeads: number;
  spamLeads: number;
  prevLeadsCount: number;
  leadsDeltaPct: number | null;
  conversionRatePct: number | null;
  directViews: number;
  dailySeries: DailyPoint[];
  topPublicPages: PageMetric[];
  topMemberModules: PageMetric[];
  topReferrers: { host: string; views: number; sharePct: number }[];
  utmCampaigns: { source: string; medium: string | null; campaign: string | null; views: number }[];
  countries: { code: string; name: string; views: number; sharePct: number }[];
  devices: { type: "desktop" | "mobile" | "tablet"; label: string; views: number; sharePct: number }[];
  locales: { locale: "es" | "en"; label: string; views: number; sharePct: number }[];
  leadsByForm: {
    formId: string;
    name: string;
    slug: string;
    total: number;
    newCount: number;
    readCount: number;
    archivedCount: number;
  }[];
  topLeadSources: {
    path: string;
    label: string;
    leads: number;
    views: number;
    conversionPct: number | null;
  }[];
  recentLeads: {
    id: string;
    formId: string;
    formName: string;
    status: DynamicFormSubmissionStatus;
    locale: DynamicFormSubmissionRow["locale"];
    sourcePath: string | null;
    createdAt: string;
    contact: ExtractedLead;
  }[];
};

const EMAIL_KEY_RE = /(email|correo|e_mail|mail)/i;
const NAME_KEY_RE = /(^name$|full_?name|nombre|apellido|contact_?name|persona|representante)/i;
const PHONE_KEY_RE = /(phone|tel|telefono|whatsapp|celular|movil|mobile)/i;
const ORG_KEY_RE = /(org|organizacion|organization|entidad|fundacion|empresa|company|institucion|ong|osc)/i;
const COUNTRY_KEY_RE = /(country|pais|ciudad|city|ubicacion|region)/i;
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const KNOWN_PATH_LABELS: Record<string, string> = {
  "/": "Inicio (redirección)",
  "/es": "Inicio (ES)",
  "/en": "Inicio (EN)",
  "/es/conoce-sigue": "Conoce SIGUE (ES)",
  "/en/conoce-sigue": "About SIGUE (EN)",
  "/es/ecosistema": "Ecosistema SIGUE (ES)",
  "/en/ecosistema": "SIGUE Ecosystem (EN)",
  "/es/miembros-sigue": "Membresía SIGUE (ES)",
  "/en/miembros-sigue": "SIGUE Membership (EN)",
  "/es/sigue-academy": "SIGUE Academy (ES)",
  "/en/sigue-academy": "SIGUE Academy (EN)",
  "/es/sigue-consulting": "SIGUE Consulting (ES)",
  "/en/sigue-consulting": "SIGUE Consulting (EN)",
  "/es/sigue-hub": "SIGUE Hub (ES)",
  "/en/sigue-hub": "SIGUE Hub (EN)",
  "/es/sigue-tracks": "SIGUE Tracks (ES)",
  "/en/sigue-tracks": "SIGUE Tracks (EN)",
  "/es/cumbre-sigue-2026": "Cumbre SIGUE 2026 (ES)",
  "/en/cumbre-sigue-2026": "SIGUE Summit 2026 (EN)",
  "/es/unete": "Únete / Voluntariado (ES)",
  "/en/unete": "Join / Volunteer (EN)",
  "/es/herramientas": "Herramientas (ES)",
  "/en/herramientas": "Tools (EN)",
  "/es/recursos": "Recursos públicos (ES)",
  "/en/recursos": "Public Resources (EN)",
  "/es/blog": "Blog (ES)",
  "/en/blog": "Blog (EN)",
  "/es/eventos": "Eventos (ES)",
  "/en/eventos": "Events (EN)",
  "/es/contacto": "Contacto (ES)",
  "/en/contacto": "Contact (EN)",
  "/es/donacion": "Donaciones (ES)",
  "/en/donacion": "Donations (EN)",
  "/login": "Acceso al portal",
  "/dashboard": "Portal · Resumen",
  "/dashboard/organizacion": "Portal · Organización",
  "/dashboard/diagnostico": "Portal · Diagnóstico",
  "/dashboard/recursos": "Portal · Biblioteca de recursos",
  "/dashboard/webinars": "Portal · Webinars y grabaciones",
  "/dashboard/directorio": "Portal · Directorio de red",
  "/dashboard/agenda": "Portal · Agenda de actividades",
  "/dashboard/proyectos": "Portal · Proyectos",
  "/dashboard/finanzas": "Portal · Finanzas",
};

const DEVICE_LABELS: Record<"desktop" | "mobile" | "tablet", string> = {
  desktop: "Escritorio",
  mobile: "Móvil",
  tablet: "Tablet",
};

/**
 * Escapes a single CSV cell safely, neutralizing spreadsheet formula injection
 * (=, +, -, @, |, tab, CR) even after leading whitespace.
 */
export function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^\s*[=+\-@|\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function answerToString(value: Json | undefined): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" || typeof item === "number" ? String(item).trim() : ""))
      .filter(Boolean)
      .join(", ");
  }
  return "";
}

/**
 * Extracts structured lead contact attributes (name, email, phone, organization, country)
 * from arbitrary dynamic form submission answers across Spanish and English field keys.
 */
export function extractLeadContact(answers: Json): ExtractedLead {
  if (!answers || Array.isArray(answers) || typeof answers !== "object") {
    return { name: null, email: null, phone: null, organization: null, country: null, summary: "" };
  }

  let name: string | null = null;
  let email: string | null = null;
  let phone: string | null = null;
  let organization: string | null = null;
  let country: string | null = null;
  const fallbackPieces: string[] = [];

  for (const [rawKey, rawValue] of Object.entries(answers)) {
    const val = answerToString(rawValue);
    if (!val || val === "true" || val === "false") continue;

    const key = rawKey.toLowerCase();
    if (!email && (EMAIL_KEY_RE.test(key) || SIMPLE_EMAIL_RE.test(val))) {
      email = val.slice(0, 120);
      continue;
    }
    if (!organization && ORG_KEY_RE.test(key)) {
      organization = val.slice(0, 120);
      continue;
    }
    if (!name && NAME_KEY_RE.test(key)) {
      name = val.slice(0, 120);
      continue;
    }
    if (!phone && PHONE_KEY_RE.test(key)) {
      phone = val.slice(0, 60);
      continue;
    }
    if (!country && COUNTRY_KEY_RE.test(key)) {
      country = val.slice(0, 80);
      continue;
    }

    if (fallbackPieces.length < 2) {
      fallbackPieces.push(val.slice(0, 90));
    }
  }

  const headline = [name, organization, email].filter(Boolean).join(" · ");
  const summary = headline || fallbackPieces.join(" · ");

  return { name, email, phone, organization, country, summary: summary.slice(0, 180) };
}

let regionDisplay: Intl.DisplayNames | null | undefined;

export function formatCountryName(code: string): string {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return clean || "Sin dato";
  if (regionDisplay === undefined) {
    try {
      regionDisplay = new Intl.DisplayNames(["es"], { type: "region" });
    } catch {
      regionDisplay = null;
    }
  }
  try {
    return regionDisplay?.of(clean) ?? clean;
  } catch {
    return clean;
  }
}

export function formatPathLabel(path: string): string {
  if (KNOWN_PATH_LABELS[path]) return KNOWN_PATH_LABELS[path];
  if (path.startsWith("/es/blog/")) return `Blog · ${path.slice(9).replaceAll("-", " ")}`;
  if (path.startsWith("/en/blog/")) return `Blog (EN) · ${path.slice(9).replaceAll("-", " ")}`;
  if (path.startsWith("/es/evento/")) return `Evento · ${path.slice(11).replaceAll("-", " ")}`;
  if (path.startsWith("/en/evento/")) return `Event (EN) · ${path.slice(11).replaceAll("-", " ")}`;
  if (path.startsWith("/es/formularios/")) return `Formulario · ${path.slice(16).replaceAll("-", " ")}`;
  if (path.startsWith("/en/formularios/")) return `Form (EN) · ${path.slice(16).replaceAll("-", " ")}`;
  if (path.startsWith("/es/herramientas/")) return `Herramienta · ${path.slice(17).replaceAll("-", " ")}`;
  if (path.startsWith("/en/herramientas/")) return `Tool (EN) · ${path.slice(17).replaceAll("-", " ")}`;
  return path;
}

function percentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function pctShare(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((count / total) * 1000) / 10;
}

function utcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shortDayLabel(isoDay: string): string {
  const parts = isoDay.split("-");
  if (parts.length !== 3) return isoDay;
  return `${parts[2]}/${parts[1]}`;
}

export function aggregateAnalytics({
  views,
  totalViewsOverride,
  prevViewsCount,
  submissions,
  prevLeadsCount,
  forms,
  days,
  now = new Date(),
}: {
  views: TrackedViewSample[];
  totalViewsOverride?: number;
  prevViewsCount: number;
  submissions: LeadSubmissionSample[];
  prevLeadsCount: number;
  forms: FormMetaSample[];
  days: number;
  now?: Date;
}): AnalyticsSummary {
  const totalViews = Math.max(totalViewsOverride ?? views.length, views.length);
  const visitors = new Set<string>();
  let publicViews = 0;
  let memberViews = 0;
  let directViews = 0;

  // Build continuous daily buckets ending on `now` (UTC).
  const dayBuckets = new Map<string, DailyPoint>();
  const dayOrder: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
    const key = utcDayKey(d);
    dayOrder.push(key);
    dayBuckets.set(key, {
      date: key,
      label: shortDayLabel(key),
      views: 0,
      memberViews: 0,
      leads: 0,
    });
  }

  const publicPathMap = new Map<string, { views: number; visitors: Set<string> }>();
  const memberPathMap = new Map<string, { views: number; visitors: Set<string> }>();
  const allPathViews = new Map<string, number>();
  const referrerMap = new Map<string, number>();
  const utmMap = new Map<string, { source: string; medium: string | null; campaign: string | null; views: number }>();
  const countryMap = new Map<string, number>();
  const deviceCounts: Record<"desktop" | "mobile" | "tablet", number> = { desktop: 0, mobile: 0, tablet: 0 };
  const localeCounts: Record<"es" | "en", number> = { es: 0, en: 0 };

  for (const row of views) {
    visitors.add(row.visitor_hash);
    const dayKey = row.viewed_at.slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.views += 1;
      if (row.is_member) bucket.memberViews += 1;
    }

    allPathViews.set(row.path, (allPathViews.get(row.path) ?? 0) + 1);

    if (row.is_member) {
      memberViews += 1;
      const entry = memberPathMap.get(row.path) ?? { views: 0, visitors: new Set<string>() };
      entry.views += 1;
      entry.visitors.add(row.visitor_hash);
      memberPathMap.set(row.path, entry);
    } else {
      publicViews += 1;
      const entry = publicPathMap.get(row.path) ?? { views: 0, visitors: new Set<string>() };
      entry.views += 1;
      entry.visitors.add(row.visitor_hash);
      publicPathMap.set(row.path, entry);
    }

    if (row.referrer_host) {
      referrerMap.set(row.referrer_host, (referrerMap.get(row.referrer_host) ?? 0) + 1);
    } else {
      directViews += 1;
    }

    if (row.utm_source) {
      const utmKey = `${row.utm_source}|${row.utm_medium ?? ""}|${row.utm_campaign ?? ""}`;
      const existing = utmMap.get(utmKey);
      if (existing) {
        existing.views += 1;
      } else {
        utmMap.set(utmKey, {
          source: row.utm_source,
          medium: row.utm_medium,
          campaign: row.utm_campaign,
          views: 1,
        });
      }
    }

    if (row.country) {
      countryMap.set(row.country, (countryMap.get(row.country) ?? 0) + 1);
    }

    if (row.device_type in deviceCounts) {
      deviceCounts[row.device_type] += 1;
    }
    if (row.locale === "es" || row.locale === "en") {
      localeCounts[row.locale] += 1;
    }
  }

  const formMap = new Map(forms.map((form) => [form.id, form]));
  const formStats = new Map<
    string,
    { formId: string; name: string; slug: string; total: number; newCount: number; readCount: number; archivedCount: number }
  >();
  for (const form of forms) {
    formStats.set(form.id, {
      formId: form.id,
      name: form.name,
      slug: form.slug,
      total: 0,
      newCount: 0,
      readCount: 0,
      archivedCount: 0,
    });
  }

  let totalLeads = 0;
  let newLeads = 0;
  let spamLeads = 0;
  const leadSourceMap = new Map<string, number>();

  const validSubmissions = submissions.filter((sub) => {
    if (sub.status === "spam") {
      spamLeads += 1;
      return false;
    }
    return true;
  });

  for (const sub of validSubmissions) {
    totalLeads += 1;
    if (sub.status === "new") newLeads += 1;

    const dayKey = sub.created_at.slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (bucket) bucket.leads += 1;

    const formEntry = formStats.get(sub.form_id) ?? {
      formId: sub.form_id,
      name: formMap.get(sub.form_id)?.name ?? "Formulario",
      slug: formMap.get(sub.form_id)?.slug ?? "formulario",
      total: 0,
      newCount: 0,
      readCount: 0,
      archivedCount: 0,
    };
    formEntry.total += 1;
    if (sub.status === "new") formEntry.newCount += 1;
    else if (sub.status === "read") formEntry.readCount += 1;
    else if (sub.status === "archived") formEntry.archivedCount += 1;
    formStats.set(sub.form_id, formEntry);

    if (sub.source_path) {
      const cleanSource = sub.source_path.split(/[?#]/)[0] || "/";
      leadSourceMap.set(cleanSource, (leadSourceMap.get(cleanSource) ?? 0) + 1);
    }
  }

  const topPublicPages: PageMetric[] = [...publicPathMap.entries()]
    .map(([path, entry]) => ({
      path,
      label: formatPathLabel(path),
      views: entry.views,
      visitors: entry.visitors.size,
      sharePct: pctShare(entry.views, publicViews),
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  const topMemberModules: PageMetric[] = [...memberPathMap.entries()]
    .map(([path, entry]) => ({
      path,
      label: formatPathLabel(path),
      views: entry.views,
      visitors: entry.visitors.size,
      sharePct: pctShare(entry.views, memberViews),
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  const externalViewsTotal = views.length - directViews;
  const topReferrers = [...referrerMap.entries()]
    .map(([host, count]) => ({
      host,
      views: count,
      sharePct: pctShare(count, externalViewsTotal || views.length),
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const utmCampaigns = [...utmMap.values()].sort((a, b) => b.views - a.views).slice(0, 8);

  const countryTotal = [...countryMap.values()].reduce((acc, value) => acc + value, 0);
  const countries = [...countryMap.entries()]
    .map(([code, count]) => ({
      code,
      name: formatCountryName(code),
      views: count,
      sharePct: pctShare(count, countryTotal),
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const devices = (["desktop", "mobile", "tablet"] as const).map((type) => ({
    type,
    label: DEVICE_LABELS[type],
    views: deviceCounts[type],
    sharePct: pctShare(deviceCounts[type], views.length),
  }));

  const localeTotal = localeCounts.es + localeCounts.en;
  const locales = ([
    { locale: "es" as const, label: "Español", views: localeCounts.es },
    { locale: "en" as const, label: "English", views: localeCounts.en },
  ]).map((item) => ({ ...item, sharePct: pctShare(item.views, localeTotal) }));

  const leadsByForm = [...formStats.values()]
    .filter((entry) => entry.total > 0 || forms.some((f) => f.id === entry.formId && f.status === "published"))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const topLeadSources = [...leadSourceMap.entries()]
    .map(([path, leads]) => {
      const pathViews = allPathViews.get(path) ?? 0;
      return {
        path,
        label: formatPathLabel(path),
        leads,
        views: pathViews,
        conversionPct: pathViews > 0 ? Math.min(100, Math.round((leads / pathViews) * 1000) / 10) : null,
      };
    })
    .sort((a, b) => b.leads - a.leads)
    .slice(0, 8);

  const recentLeads = [...validSubmissions]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 8)
    .map((sub) => ({
      id: sub.id,
      formId: sub.form_id,
      formName: formMap.get(sub.form_id)?.name ?? "Formulario",
      status: sub.status,
      locale: sub.locale,
      sourcePath: sub.source_path,
      createdAt: sub.created_at,
      contact: extractLeadContact(sub.answers),
    }));

  const conversionRatePct =
    publicViews > 0 ? Math.round((totalLeads / publicViews) * 1000) / 10 : null;

  return {
    days,
    totalViews,
    prevViewsCount,
    viewsDeltaPct: percentDelta(totalViews, prevViewsCount),
    uniqueVisitors: visitors.size,
    publicViews,
    memberViews,
    totalLeads,
    newLeads,
    spamLeads,
    prevLeadsCount,
    leadsDeltaPct: percentDelta(totalLeads, prevLeadsCount),
    conversionRatePct,
    directViews,
    dailySeries: dayOrder.map((key) => dayBuckets.get(key)!),
    topPublicPages,
    topMemberModules,
    topReferrers,
    utmCampaigns,
    countries,
    devices,
    locales,
    leadsByForm,
    topLeadSources,
    recentLeads,
  };
}
