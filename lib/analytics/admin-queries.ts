import "server-only";

import { requireAdmin } from "@/lib/auth/authorization";
import { isMissingColumn, isMissingRelation } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

import {
  aggregateAnalytics,
  type AnalyticsSummary,
  type FormMetaSample,
  type LeadSubmissionSample,
  type TrackedViewSample,
} from "./leads";

export type AnalyticsWindow = 7 | 30 | 90;

export type AdminDashboardSnapshot = {
  analyticsAvailable: boolean;
  trackingConfigured: boolean;
  truncatedViews: boolean;
  summary: AnalyticsSummary;
  totals: {
    posts: number;
    publishedPosts: number;
    events: number;
    upcomingEvents: number;
    series: number;
    pendingComments: number;
    allTimeLeads: number;
    unreadLeads: number;
    totalOrgs: number;
    approvedOrgs: number;
    submittedOrgs: number;
    directoryOrgs: number;
    completedDiagnostics: number;
  };
};

const MAX_VIEW_ROWS = 10_000;
const BATCH_SIZE = 1000;

export function parseAnalyticsWindow(raw?: string): AnalyticsWindow {
  if (raw === "7") return 7;
  if (raw === "90") return 90;
  return 30;
}

export async function getAdminAnalytics(days: AnalyticsWindow = 30): Promise<AdminDashboardSnapshot> {
  await requireAdmin("analytics.view");
  const supabase = await createClient();

  const now = new Date();
  const since = new Date(now.getTime() - days * 86_400_000);
  const prevSince = new Date(now.getTime() - days * 2 * 86_400_000);
  const sinceIso = since.toISOString();
  const prevSinceIso = prevSince.toISOString();
  const nowIso = now.toISOString();

  // Fetch core CMS, member, and lead counts in parallel.
  const [
    postsRes,
    publishedPostsRes,
    eventsRes,
    upcomingEventsRes,
    seriesRes,
    pendingCommentsRes,
    allLeadsRes,
    unreadLeadsRes,
    prevLeadsRes,
    formsRes,
    submissionsRes,
    orgsRes,
    diagnosticsRes,
    prevViewsRes,
  ] = await Promise.all([
    supabase.from("blog_posts").select("id", { count: "exact", head: true }),
    supabase.from("blog_posts").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("events").select("id", { count: "exact", head: true }),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("status", "published")
      .gte("ends_at", nowIso),
    supabase.from("blog_series").select("id", { count: "exact", head: true }),
    supabase.from("blog_comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("dynamic_form_submissions").select("id", { count: "exact", head: true }).neq("status", "spam"),
    supabase.from("dynamic_form_submissions").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase
      .from("dynamic_form_submissions")
      .select("id", { count: "exact", head: true })
      .neq("status", "spam")
      .gte("created_at", prevSinceIso)
      .lt("created_at", sinceIso),
    supabase.from("dynamic_forms").select("id,name,slug,status").order("name"),
    supabase
      .from("dynamic_form_submissions")
      .select("id,form_id,locale,status,answers,source_path,created_at")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(2000),
    supabase.from("organizations").select("id,status,directory_visible"),
    supabase
      .from("organization_diagnostics")
      .select("id", { count: "exact", head: true })
      .not("completed_at", "is", null),
    supabase
      .from("site_page_views")
      .select("id", { count: "exact", head: true })
      .gte("viewed_at", prevSinceIso)
      .lt("viewed_at", sinceIso),
  ]);

  // Handle zero-downtime missing `directory_visible` column on organizations.
  let orgRows: { id: string; status: string; directory_visible?: boolean }[] = [];
  if (orgsRes.error && isMissingColumn(orgsRes.error)) {
    const fallbackOrgs = await supabase.from("organizations").select("id,status");
    orgRows = (fallbackOrgs.data ?? []).map((row) => ({ ...row, directory_visible: false }));
  } else if (!orgsRes.error && orgsRes.data) {
    orgRows = orgsRes.data;
  }

  const completedDiagnostics =
    diagnosticsRes.error && isMissingRelation(diagnosticsRes.error) ? 0 : (diagnosticsRes.count ?? 0);

  // Page views: handle zero-downtime deployment gracefully if migration hasn't run yet.
  let analyticsAvailable = true;
  let truncatedViews = false;
  let totalViewsExact = 0;
  let prevViewsCount = 0;
  const views: TrackedViewSample[] = [];

  if (prevViewsRes.error && isMissingRelation(prevViewsRes.error)) {
    analyticsAvailable = false;
  } else {
    prevViewsCount = prevViewsRes.count ?? 0;
    for (let from = 0; from < MAX_VIEW_ROWS; from += BATCH_SIZE) {
      const batch = await supabase
        .from("site_page_views")
        .select(
          "viewed_at,path,locale,referrer_host,utm_source,utm_medium,utm_campaign,device_type,country,visitor_hash,is_member",
          { count: from === 0 ? "exact" : undefined },
        )
        .gte("viewed_at", sinceIso)
        .order("viewed_at", { ascending: false })
        .range(from, from + BATCH_SIZE - 1);

      if (batch.error) {
        if (isMissingRelation(batch.error)) {
          analyticsAvailable = false;
        }
        break;
      }
      if (from === 0 && typeof batch.count === "number") {
        totalViewsExact = batch.count;
      }
      views.push(...(batch.data as TrackedViewSample[]));
      if (batch.data.length < BATCH_SIZE) break;
    }
    if (totalViewsExact > views.length) {
      truncatedViews = true;
    }
  }

  const forms: FormMetaSample[] = formsRes.data ?? [];
  const submissions: LeadSubmissionSample[] = (submissionsRes.data as LeadSubmissionSample[] | null) ?? [];

  const summary = aggregateAnalytics({
    views,
    totalViewsOverride: totalViewsExact || views.length,
    prevViewsCount,
    submissions,
    prevLeadsCount: prevLeadsRes.count ?? 0,
    forms,
    days,
    now,
  });

  const approvedOrgs = orgRows.filter((row) => row.status === "approved").length;
  const submittedOrgs = orgRows.filter((row) => row.status === "submitted").length;
  const directoryOrgs = orgRows.filter((row) => row.status === "approved" && row.directory_visible).length;

  return {
    analyticsAvailable,
    trackingConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    truncatedViews,
    summary,
    totals: {
      posts: postsRes.count ?? 0,
      publishedPosts: publishedPostsRes.count ?? 0,
      events: eventsRes.count ?? 0,
      upcomingEvents: upcomingEventsRes.count ?? 0,
      series: seriesRes.count ?? 0,
      pendingComments: pendingCommentsRes.count ?? 0,
      allTimeLeads: allLeadsRes.count ?? 0,
      unreadLeads: unreadLeadsRes.count ?? 0,
      totalOrgs: orgRows.length,
      approvedOrgs,
      submittedOrgs,
      directoryOrgs,
      completedDiagnostics,
    },
  };
}
