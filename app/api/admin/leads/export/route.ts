import { NextResponse } from "next/server";
import { z } from "zod";

import { csvCell, extractLeadContact } from "@/lib/analytics/leads";
import { getAuthenticatedProfile, profileHasPermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import type { DynamicFormSubmissionRow, DynamicFormSubmissionStatus } from "@/types/supabase";

const ALLOWED_STATUSES: DynamicFormSubmissionStatus[] = ["new", "read", "archived", "spam"];

export async function GET(request: Request) {
  const profile = await getAuthenticatedProfile();
  if (!profileHasPermission(profile, "leads.manage")) {
    return NextResponse.json({ error: profile ? "Forbidden" : "Unauthorized" }, { status: profile ? 403 : 401 });
  }

  const url = new URL(request.url);
  const formIdParam = url.searchParams.get("form");
  const statusParam = url.searchParams.get("status");
  const daysParam = url.searchParams.get("days");

  let formId: string | null = null;
  if (formIdParam) {
    if (!z.uuid().safeParse(formIdParam).success) {
      return NextResponse.json({ error: "Invalid form filter" }, { status: 400 });
    }
    formId = formIdParam;
  }

  const statusFilter = ALLOWED_STATUSES.find((status) => status === statusParam) ?? null;
  const days = daysParam === "7" ? 7 : daysParam === "30" ? 30 : daysParam === "90" ? 90 : null;
  const sinceIso = days ? new Date(Date.now() - days * 86_400_000).toISOString() : null;

  const supabase = await createClient();
  const formsRes = await supabase.from("dynamic_forms").select("id,name");
  if (formsRes.error) {
    return NextResponse.json({ error: "Unable to export" }, { status: 500 });
  }
  const formNames = new Map(formsRes.data.map((form) => [form.id, form.name]));

  const submissions: DynamicFormSubmissionRow[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase
      .from("dynamic_form_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, from + 999);

    if (formId) query = query.eq("form_id", formId);
    if (statusFilter) {
      query = query.eq("status", statusFilter);
    } else {
      // Exclude spam from consolidated lead exports unless explicitly filtered.
      query = query.neq("status", "spam");
    }
    if (sinceIso) query = query.gte("created_at", sinceIso);

    const batch = await query;
    if (batch.error) {
      return NextResponse.json({ error: "Unable to export" }, { status: 500 });
    }
    submissions.push(...batch.data);
    if (batch.data.length < 1000) break;
  }

  const header = [
    "id",
    "fecha",
    "formulario",
    "estado",
    "idioma",
    "pagina_origen",
    "nombre",
    "correo",
    "telefono",
    "organizacion",
    "pais_ciudad",
    "resumen",
    "notas",
  ];

  const rows = submissions.map((item) => {
    const contact = extractLeadContact(item.answers);
    return [
      item.id,
      item.created_at,
      formNames.get(item.form_id) ?? "Formulario",
      item.status,
      item.locale,
      item.source_path ?? "",
      contact.name ?? "",
      contact.email ?? "",
      contact.phone ?? "",
      contact.organization ?? "",
      contact.country ?? "",
      contact.summary,
      item.admin_notes ?? "",
    ];
  });

  const body = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(`\uFEFF${body}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="sigue-leads-${stamp}.csv"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
