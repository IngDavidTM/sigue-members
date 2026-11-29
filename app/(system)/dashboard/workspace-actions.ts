"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/lib/auth/authorization";
import { DIAGNOSTIC_VERSION, missingQuestions, parseAnswers } from "@/lib/members/diagnostic";
import { parseExpense, parseFinanceYear, parseProject, parseYear } from "@/lib/members/finance";
import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { workspaceCopy, type WorkspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace } from "@/lib/members/workspace-queries";
import { createClient } from "@/lib/supabase/server";

import type { MemberFormState } from "./organizacion/actions";

type Editable = { organizationId: string; text: WorkspaceCopy };

/** The organization always comes from the session; viewers cannot write. */
async function editable(): Promise<Editable | { error: string }> {
  await requireUser();
  const text = workspaceCopy(await getMemberLocale());
  const workspace = await getWorkspace();
  if (workspace.state !== "ready") redirect("/dashboard/organizacion");
  if (!canEdit(workspace.role)) return { error: text.errors.readOnly };
  return { organizationId: workspace.organization.id, text };
}

function fieldErrors(errors: Record<string, string>, text: WorkspaceCopy): MemberFormState {
  return {
    error: text.errors.generic,
    fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, code]) => [field, [text.errors[code as keyof typeof text.errors] ?? text.errors.generic]])),
  };
}

function refresh() {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/admin/miembros", "layout");
}

const uuid = (value: FormDataEntryValue | null) => (z.uuid().safeParse(value).success ? String(value) : null);

// Projects ---------------------------------------------------------------------------

export async function saveProject(_state: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const context = await editable();
  if ("error" in context) return context;
  const { organizationId, text } = context;
  const parsed = parseProject(formData);
  if (parsed.errors) return fieldErrors(parsed.errors, text);
  const supabase = await createClient();
  const id = uuid(formData.get("id"));
  const { error } = id
    ? await supabase.from("organization_projects").update(parsed.data!).eq("id", id).eq("organization_id", organizationId)
    : await supabase.from("organization_projects").insert({ ...parsed.data!, organization_id: organizationId });
  if (error) return { error: text.errors.database };
  refresh();
  redirect("/dashboard/proyectos?saved=1");
}

export async function deleteProject(formData: FormData) {
  const context = await editable();
  if ("error" in context) redirect("/dashboard/proyectos");
  const id = uuid(formData.get("id"));
  if (id) {
    const supabase = await createClient();
    await supabase.from("organization_projects").delete().eq("id", id).eq("organization_id", context.organizationId);
  }
  refresh();
  redirect("/dashboard/proyectos?deleted=1");
}

// Finances ---------------------------------------------------------------------------

export async function saveFinanceYear(_state: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const context = await editable();
  if ("error" in context) return context;
  const { organizationId, text } = context;
  const year = parseYear(formData.get("year"), 0);
  if (!year) return { error: text.errors.generic };
  const parsed = parseFinanceYear(formData);
  if (parsed.errors) return fieldErrors(parsed.errors, text);
  const supabase = await createClient();
  const { error } = await supabase.from("organization_finance_years")
    .upsert({ ...parsed.data!, organization_id: organizationId, year }, { onConflict: "organization_id,year" });
  if (error) return { error: text.errors.database };
  refresh();
  redirect(`/dashboard/finanzas?anio=${year}&saved=1`);
}

export async function addExpense(_state: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const context = await editable();
  if ("error" in context) return context;
  const { organizationId, text } = context;
  const parsed = parseExpense(formData);
  if (parsed.errors) return fieldErrors(parsed.errors, text);
  const supabase = await createClient();
  const { error } = await supabase.from("organization_expenses").insert({ ...parsed.data!, organization_id: organizationId });
  // 23503: the project is not one of this organization's.
  if (error?.code === "23503") return fieldErrors({ project_id: "invalid" }, text);
  if (error) return { error: text.errors.database };
  refresh();
  redirect(`/dashboard/finanzas?anio=${parsed.data!.spent_on.slice(0, 4)}&saved=1#gastos`);
}

export async function deleteExpense(formData: FormData) {
  const context = await editable();
  const year = parseYear(formData.get("year"), new Date().getFullYear());
  if ("error" in context) redirect(`/dashboard/finanzas?anio=${year}`);
  const id = uuid(formData.get("id"));
  if (id) {
    const supabase = await createClient();
    await supabase.from("organization_expenses").delete().eq("id", id).eq("organization_id", context.organizationId);
  }
  refresh();
  redirect(`/dashboard/finanzas?anio=${year}#gastos`);
}

// Diagnostic -------------------------------------------------------------------------

export async function saveDiagnostic(_state: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const context = await editable();
  if ("error" in context) return context;
  const { organizationId, text } = context;
  const answers = parseAnswers(formData);
  const finish = formData.get("intent") === "finish";
  if (finish) {
    const missing = missingQuestions(answers);
    if (missing.length) {
      return { error: text.errors.incomplete, fieldErrors: Object.fromEntries(missing.map((id) => [id, [text.errors.required]])) };
    }
  }
  const supabase = await createClient();
  const { data: draft, error: readError } = await supabase.from("organization_diagnostics").select("id")
    .eq("organization_id", organizationId).is("completed_at", null).maybeSingle();
  if (readError) return { error: text.errors.database };
  const values = { answers, completed_at: finish ? new Date().toISOString() : null };
  const { error } = draft
    ? await supabase.from("organization_diagnostics").update(values).eq("id", draft.id)
    : await supabase.from("organization_diagnostics").insert({ ...values, organization_id: organizationId, version: DIAGNOSTIC_VERSION });
  if (error) return { error: error.code === "23514" ? text.errors.incomplete : text.errors.database };
  refresh();
  redirect(finish ? "/dashboard/diagnostico?done=1" : "/dashboard/diagnostico?saved=1");
}

export async function discardDiagnostic() {
  const context = await editable();
  if (!("error" in context)) {
    const supabase = await createClient();
    await supabase.from("organization_diagnostics").delete().eq("organization_id", context.organizationId).is("completed_at", null);
  }
  refresh();
  redirect("/dashboard/diagnostico");
}
