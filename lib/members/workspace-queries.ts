import "server-only";

import { cache } from "react";

import { isMissingRelation } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type {
  OrganizationChangeLogRow, OrganizationDiagnosticRow, OrganizationExpenseRow, OrganizationFinanceYearRow, OrganizationProjectRow,
} from "@/types/supabase";

import { getMyOrganization } from "./organization-queries";

type Result<T> = { data: T | null; error: { code?: string; message: string } | null };

class MissingTable extends Error {}

function unwrap<T>(result: Result<T>, fallback: T): T {
  if (isMissingRelation(result.error)) throw new MissingTable();
  if (result.error) throw new Error(result.error.message);
  return result.data ?? fallback;
}

/** Runs a loader and answers null while the phase 3–4 tables are not deployed yet. */
export async function whenAvailable<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof MissingTable) return null;
    throw error;
  }
}

/** The signed-in person's organization and role, or why there is none. */
export const getWorkspace = cache(async () => {
  const mine = await getMyOrganization();
  if (!mine.available) return { state: "unavailable" as const };
  if (!mine.organization) return { state: "none" as const };
  return { state: "ready" as const, organization: mine.organization, role: mine.role, team: mine.team };
});

export async function listProjects(organizationId: string) {
  const supabase = await createClient();
  return unwrap(await supabase.from("organization_projects").select("*").eq("organization_id", organizationId)
    .order("status").order("created_at", { ascending: false }), [] as OrganizationProjectRow[]);
}

export async function getProject(organizationId: string, id: string) {
  const supabase = await createClient();
  return unwrap(await supabase.from("organization_projects").select("*").eq("organization_id", organizationId).eq("id", id).maybeSingle(), null as OrganizationProjectRow | null);
}

export async function listFinanceYears(organizationId: string) {
  const supabase = await createClient();
  return unwrap(await supabase.from("organization_finance_years").select("*").eq("organization_id", organizationId)
    .order("year", { ascending: false }), [] as OrganizationFinanceYearRow[]);
}

export async function listExpenses(organizationId: string, options: { year?: number } = {}) {
  const supabase = await createClient();
  let query = supabase.from("organization_expenses").select("*").eq("organization_id", organizationId);
  if (options.year) query = query.gte("spent_on", `${options.year}-01-01`).lte("spent_on", `${options.year}-12-31`);
  return unwrap(await query.order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000), [] as OrganizationExpenseRow[]);
}

export async function listDiagnostics(organizationId: string) {
  const supabase = await createClient();
  return unwrap(await supabase.from("organization_diagnostics").select("*").eq("organization_id", organizationId)
    .order("created_at", { ascending: false }), [] as OrganizationDiagnosticRow[]);
}

export async function listChangeLog(organizationId: string, limit = 15) {
  const supabase = await createClient();
  const rows = unwrap(await supabase.from("organization_change_log").select("*").eq("organization_id", organizationId)
    .order("changed_at", { ascending: false }).limit(limit), [] as OrganizationChangeLogRow[]);
  const ids = [...new Set(rows.map((row) => row.changed_by).filter((value): value is string => Boolean(value)))];
  const profiles = ids.length ? await supabase.from("profiles").select("id,full_name,email").in("id", ids) : { data: [], error: null };
  const byId = new Map((profiles.data ?? []).map((profile) => [profile.id, profile.full_name || profile.email]));
  return rows.map((row) => ({ ...row, who: row.changed_by ? byId.get(row.changed_by) ?? null : null }));
}

/** Latest completed diagnostic and the one in progress, if any. */
export function splitDiagnostics(rows: OrganizationDiagnosticRow[]) {
  const completed = rows.filter((row) => row.completed_at).sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  return { latest: completed[0] ?? null, previous: completed[1] ?? null, completed, draft: rows.find((row) => !row.completed_at) ?? null };
}
