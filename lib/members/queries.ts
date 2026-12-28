import "server-only";

import { cache } from "react";

import { isMissingRelation } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { EventRecordingRow, SigueAxis } from "@/types/supabase";

import type { MemberLocale } from "./recordings";

export type MemberWebinar = {
  eventId: string;
  axis: SigueAxis | null;
  startsAt: string;
  timezone: string;
  imageUrl: string | null;
  imageAlt: string | null;
  title: string;
  excerpt: string | null;
  publicPath: string | null;
};

type EventInfo = { id: string; starts_at: string; ends_at: string; timezone: string; featured_image_url: string | null };
type TranslationInfo = { event_id: string; locale: string; title: string; slug: string; excerpt: string | null; image_alt: string | null };

function toWebinar(
  recording: Pick<EventRecordingRow, "event_id" | "sigue_axis">,
  event: EventInfo,
  translations: TranslationInfo[],
  locale: MemberLocale,
): MemberWebinar {
  const own = translations.find((item) => item.locale === locale);
  const fallback = own ?? translations[0];
  return {
    eventId: recording.event_id,
    axis: recording.sigue_axis,
    startsAt: event.starts_at,
    timezone: event.timezone,
    imageUrl: event.featured_image_url,
    imageAlt: fallback?.image_alt ?? null,
    title: fallback?.title ?? "SIGUE Network",
    excerpt: fallback?.excerpt ?? null,
    publicPath: fallback ? `/${fallback.locale}/evento/${fallback.slug}` : null,
  };
}

/**
 * Recordings a signed-in member can watch. RLS already limits members to
 * published recordings of past events; the explicit filters keep admins
 * (who can read everything) seeing the same list as members.
 */
export async function listMemberWebinars(locale: MemberLocale, options: { axis?: SigueAxis; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase.from("event_recordings").select("event_id,sigue_axis").eq("is_published", true);
  if (options.axis) query = query.eq("sigue_axis", options.axis);
  const { data: recordings, error } = await query;
  if (isMissingRelation(error)) return [];
  if (error) throw new Error(error.message);
  if (!recordings.length) return [];

  const ids = recordings.map((item) => item.event_id);
  const [eventsResult, translationsResult] = await Promise.all([
    supabase.from("events").select("id,starts_at,ends_at,timezone,featured_image_url").in("id", ids).in("status", ["published", "cancelled"]).lte("ends_at", new Date().toISOString()),
    supabase.from("event_translations").select("event_id,locale,title,slug,excerpt,image_alt").in("event_id", ids),
  ]);
  if (eventsResult.error) throw new Error(eventsResult.error.message);
  if (translationsResult.error) throw new Error(translationsResult.error.message);

  const events = new Map(eventsResult.data.map((event) => [event.id, event]));
  const webinars = recordings
    .filter((recording) => events.has(recording.event_id))
    .map((recording) => toWebinar(
      recording,
      events.get(recording.event_id)!,
      translationsResult.data.filter((item) => item.event_id === recording.event_id),
      locale,
    ))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return options.limit ? webinars.slice(0, options.limit) : webinars;
}

/** Cached per request: the page and its metadata both need it. */
export const getMemberWebinar = cache(async (eventId: string, locale: MemberLocale) => {
  const supabase = await createClient();
  const { data: recording, error } = await supabase
    .from("event_recordings")
    .select("*")
    .eq("event_id", eventId)
    .eq("is_published", true)
    .maybeSingle();
  if (isMissingRelation(error)) return null;
  if (error) throw new Error(error.message);
  if (!recording) return null;

  const [eventResult, translationsResult] = await Promise.all([
    supabase.from("events").select("id,starts_at,ends_at,timezone,featured_image_url").eq("id", eventId).in("status", ["published", "cancelled"]).lte("ends_at", new Date().toISOString()).maybeSingle(),
    supabase.from("event_translations").select("event_id,locale,title,slug,excerpt,image_alt").eq("event_id", eventId),
  ]);
  if (eventResult.error) throw new Error(eventResult.error.message);
  if (translationsResult.error) throw new Error(translationsResult.error.message);
  if (!eventResult.data) return null;

  const summary = locale === "en"
    ? recording.summary_en_html || recording.summary_es_html
    : recording.summary_es_html || recording.summary_en_html;
  return {
    ...toWebinar(recording, eventResult.data, translationsResult.data, locale),
    videoUrl: recording.video_url,
    summaryHtml: summary,
    materials: recording.materials ?? [],
  };
});

export async function countUpcomingEvents() {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("status", "published")
    .gte("ends_at", new Date().toISOString());
  if (error) return 0;
  return count ?? 0;
}

export type MemberUpcomingEvent = {
  id: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  allDay: boolean;
  attendanceMode: "in_person" | "virtual" | "hybrid";
  title: string;
  excerpt: string | null;
  slug: string;
  publicPath: string;
  registrationUrl: string | null;
  registrationDeadline: string | null;
  isFree: boolean;
  venueLabel: string | null;
  virtualUrl: string | null;
};

/** Published upcoming events for the member Agenda and Overview strip. */
export async function listUpcomingMemberEvents(locale: MemberLocale, options: { limit?: number } = {}): Promise<MemberUpcomingEvent[]> {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data: events, error } = await supabase
    .from("events")
    .select("id,starts_at,ends_at,timezone,all_day,attendance_mode,venue_id,registration_url,registration_deadline,is_free")
    .eq("status", "published")
    .lte("published_at", now)
    .gte("ends_at", now)
    .order("starts_at", { ascending: true });
  if (isMissingRelation(error) || error || !events?.length) return [];

  const sliced = options.limit ? events.slice(0, options.limit) : events;
  const ids = sliced.map((item) => item.id);
  const venueIds = sliced.flatMap((item) => (item.venue_id ? [item.venue_id] : []));

  const [translationsResult, venuesResult, accessResult] = await Promise.all([
    supabase.from("event_translations").select("event_id,locale,title,slug,excerpt").in("event_id", ids),
    venueIds.length
      ? supabase.from("event_venues").select("id,name,city,country").in("id", venueIds)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string; city: string | null; country: string | null }>, error: null }),
    supabase.from("public_event_access").select("event_id,virtual_url").in("event_id", ids),
  ]);
  if (translationsResult.error) return [];

  const venues = new Map((venuesResult.data ?? []).map((v) => [v.id, v]));
  const access = new Map((accessResult.data ?? []).map((a) => [a.event_id, a.virtual_url]));

  return sliced.flatMap((event) => {
    const translations = (translationsResult.data ?? []).filter((t) => t.event_id === event.id);
    const chosen = translations.find((t) => t.locale === locale) ?? translations[0];
    if (!chosen) return [];
    const venue = event.venue_id ? venues.get(event.venue_id) : null;
    const venueLabel = venue ? [venue.name, venue.city, venue.country].filter(Boolean).join(", ") : null;
    return [{
      id: event.id,
      startsAt: event.starts_at,
      endsAt: event.ends_at,
      timezone: event.timezone,
      allDay: event.all_day,
      attendanceMode: event.attendance_mode,
      title: chosen.title,
      excerpt: chosen.excerpt,
      slug: chosen.slug,
      publicPath: `/${chosen.locale}/evento/${chosen.slug}`,
      registrationUrl: event.registration_url,
      registrationDeadline: event.registration_deadline,
      isFree: event.is_free,
      venueLabel,
      virtualUrl: access.get(event.id) ?? null,
    }];
  });
}

/** Downloadable materials attached to published past event recordings. */
export async function listMemberWebinarMaterials(locale: MemberLocale) {
  const supabase = await createClient();
  const { data: recordings, error } = await supabase
    .from("event_recordings")
    .select("event_id,sigue_axis,materials")
    .eq("is_published", true);
  if (isMissingRelation(error) || error || !recordings?.length) return [];

  const withMaterials = recordings.filter((item) => Array.isArray(item.materials) && item.materials.length > 0);
  if (!withMaterials.length) return [];

  const ids = withMaterials.map((item) => item.event_id);
  const [eventsResult, translationsResult] = await Promise.all([
    supabase.from("events").select("id").in("id", ids).in("status", ["published", "cancelled"]).lte("ends_at", new Date().toISOString()),
    supabase.from("event_translations").select("event_id,locale,title").in("event_id", ids),
  ]);
  if (eventsResult.error || translationsResult.error) return [];

  const validIds = new Set(eventsResult.data.map((event) => event.id));
  return withMaterials
    .filter((rec) => validIds.has(rec.event_id))
    .map((rec) => {
      const translations = translationsResult.data.filter((t) => t.event_id === rec.event_id);
      const chosen = translations.find((t) => t.locale === locale) ?? translations[0];
      return {
        eventId: rec.event_id,
        eventTitle: chosen?.title ?? "SIGUE Network",
        axis: rec.sigue_axis,
        materials: rec.materials ?? [],
      };
    });
}
