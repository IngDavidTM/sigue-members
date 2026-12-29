import Link from "next/link";
import { Download } from "lucide-react";

import { extractLeadContact } from "@/lib/analytics/leads";
import { requireAdmin } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import type { DynamicFormSubmissionStatus } from "@/types/supabase";

import styles from "../content.module.css";

export const metadata = { title: "Respuestas y Leads" };
const PAGE_SIZE = 100;

const STATUS_OPTIONS: { value: DynamicFormSubmissionStatus | ""; label: string }[] = [
  { value: "", label: "Todas" },
  { value: "new", label: "Nuevas" },
  { value: "read", label: "Leídas" },
  { value: "archived", label: "Archivadas" },
  { value: "spam", label: "Spam" },
];

const STATUS_LABEL: Record<DynamicFormSubmissionStatus, string> = {
  new: "Nueva",
  read: "Leída",
  archived: "Archivada",
  spam: "Spam",
};

const df = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ form?: string; status?: string; page?: string }>;
}) {
  await requireAdmin("leads.manage");
  const filters = await searchParams;
  const supabase = await createClient();

  const forms = await supabase.from("dynamic_forms").select("id,name,slug").order("name");
  if (forms.error) throw new Error(forms.error.message);

  const selectedForm = forms.data.find((form) => form.id === filters.form);
  const selectedStatus = (["new", "read", "archived", "spam"] as const).find(
    (status) => status === filters.status,
  );
  const currentPage = Math.max(1, Number.parseInt(filters.page ?? "1", 10) || 1);

  let query = supabase
    .from("dynamic_form_submissions")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });
  if (selectedForm) query = query.eq("form_id", selectedForm.id);
  if (selectedStatus) query = query.eq("status", selectedStatus);

  const submissions = await query.range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1);
  if (submissions.error) throw new Error(submissions.error.message);

  const totalCount = submissions.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filterHref = (next: { form?: string; status?: string; page?: number }) => {
    const queryParams = new URLSearchParams();
    const formValue = next.form !== undefined ? next.form : selectedForm?.id;
    const statusValue = next.status !== undefined ? next.status : selectedStatus;
    if (formValue) queryParams.set("form", formValue);
    if (statusValue) queryParams.set("status", statusValue);
    if (next.page && next.page > 1) queryParams.set("page", String(next.page));
    const qs = queryParams.toString();
    return qs ? `/admin/respuestas?${qs}` : "/admin/respuestas";
  };

  const exportParams = new URLSearchParams();
  if (selectedForm) exportParams.set("form", selectedForm.id);
  if (selectedStatus) exportParams.set("status", selectedStatus);
  const exportLeadsHref = exportParams.toString()
    ? `/api/admin/leads/export?${exportParams}`
    : "/api/admin/leads/export";

  const names = new Map(forms.data.map((form) => [form.id, form.name]));

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Bandeja de captación</span>
          <h1>Respuestas y Leads</h1>
          <p>
            {totalCount} {totalCount === 1 ? "registro encontrado" : "registros encontrados"}. Filtra por
            estado o formulario y exporta tus leads listos para CRM.
          </p>
        </div>

        <div className={styles.headerActions}>
          <a className={styles.primaryLink} href={exportLeadsHref} download>
            <Download size={16} aria-hidden="true" />
            Exportar leads (CSV)
          </a>
          {selectedForm ? (
            <a className={styles.secondaryLink} href={`/api/admin/forms/${selectedForm.id}/export`} download>
              CSV completo del formulario
            </a>
          ) : null}
        </div>
      </header>

      <nav className={styles.filterBar} aria-label="Filtrar por estado">
        {STATUS_OPTIONS.map((opt) => {
          const active = (selectedStatus ?? "") === opt.value;
          return (
            <Link
              key={opt.value || "all"}
              href={filterHref({ status: opt.value, page: 1 })}
              aria-current={active ? "page" : undefined}
            >
              {opt.label}
            </Link>
          );
        })}
      </nav>

      <form className={styles.card} style={{ marginBottom: 18 }}>
        <div className={styles.fields2}>
          <label className={styles.field}>
            <span>Formulario</span>
            <select name="form" defaultValue={selectedForm?.id ?? ""}>
              <option value="">Todos los formularios</option>
              {forms.data.map((form) => (
                <option value={form.id} key={form.id}>
                  {form.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Estado</span>
            <select name="status" defaultValue={selectedStatus ?? ""}>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || "all"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className={styles.smallButton} type="submit" style={{ marginTop: 14 }}>
          Aplicar filtros
        </button>
      </form>

      {submissions.data.length ? (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Contacto / Lead</th>
                  <th>Formulario</th>
                  <th>Origen</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {submissions.data.map((submission) => {
                  const contact = extractLeadContact(submission.answers);
                  const headline =
                    contact.name || contact.organization || contact.email || "Respuesta recibida";
                  const subline = [
                    contact.organization && contact.name ? contact.organization : null,
                    contact.email && contact.email !== headline ? contact.email : null,
                    contact.phone,
                    contact.country,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <tr key={submission.id}>
                      <td>
                        <strong>{headline}</strong>
                        <small>{subline || contact.summary || "Sin resumen adicional"}</small>
                      </td>
                      <td>
                        <strong>{names.get(submission.form_id) ?? "Formulario"}</strong>
                        <small>{submission.locale.toUpperCase()}</small>
                      </td>
                      <td>
                        <small>{submission.source_path || "Directo"}</small>
                      </td>
                      <td>
                        <span className={styles.status} data-status={submission.status}>
                          {STATUS_LABEL[submission.status]}
                        </span>
                      </td>
                      <td>{df.format(new Date(submission.created_at))}</td>
                      <td>
                        <Link href={`/admin/respuestas/${submission.id}`}>Abrir</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pageCount > 1 ? (
            <nav aria-label="Páginas de respuestas" className={styles.pagination}>
              {currentPage > 1 ? (
                <Link className={styles.secondaryLink} href={filterHref({ page: currentPage - 1 })}>
                  Anterior
                </Link>
              ) : null}
              <span>
                Página {currentPage} de {pageCount}
              </span>
              {currentPage < pageCount ? (
                <Link className={styles.secondaryLink} href={filterHref({ page: currentPage + 1 })}>
                  Siguiente
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      ) : (
        <div className={styles.empty}>
          <h2>No hay respuestas con estos filtros</h2>
          <p>Los nuevos envíos de formularios y leads aparecerán aquí.</p>
        </div>
      )}
    </div>
  );
}
