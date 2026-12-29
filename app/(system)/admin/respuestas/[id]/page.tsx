import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail } from "lucide-react";

import { retryDynamicFormNotification, updateDynamicSubmission } from "@/app/(system)/admin/actions/forms";
import { extractLeadContact } from "@/lib/analytics/leads";
import { requireAdmin } from "@/lib/auth/authorization";
import { getFieldOptions } from "@/lib/forms/options";
import { safeMailto } from "@/lib/members/format";
import { createClient } from "@/lib/supabase/server";

import styles from "../../content.module.css";

export const metadata = { title: "Detalle de respuesta" };

export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("leads.manage");
  const { id } = await params;
  const supabase = await createClient();

  const submission = await supabase.from("dynamic_form_submissions").select("*").eq("id", id).maybeSingle();
  if (submission.error) throw new Error(submission.error.message);
  if (!submission.data) notFound();

  const [form, fields, notification] = await Promise.all([
    supabase.from("dynamic_forms").select("*").eq("id", submission.data.form_id).maybeSingle(),
    supabase.from("dynamic_form_fields").select("*").eq("form_id", submission.data.form_id).order("sort_order"),
    supabase.from("dynamic_form_notifications").select("*").eq("submission_id", id).maybeSingle(),
  ]);
  if (form.error || fields.error || notification.error) {
    throw new Error(form.error?.message ?? fields.error?.message ?? notification.error?.message);
  }
  if (!form.data) notFound();

  const answers =
    submission.data.answers && !Array.isArray(submission.data.answers) && typeof submission.data.answers === "object"
      ? submission.data.answers
      : {};
  const contact = extractLeadContact(submission.data.answers);
  const mailtoHref = safeMailto(contact.email);

  const showValue = (field: (typeof fields.data)[number]) => {
    const raw = answers[field.field_key];
    const options = new Map(getFieldOptions(field.options).map((item) => [item.value, item.label_es]));
    if (Array.isArray(raw)) return raw.map(String).map((item) => options.get(item) ?? item).join(", ");
    if (typeof raw === "boolean") return raw ? "Sí" : "No";
    return String(raw ?? "—");
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Lead y respuesta</span>
          <h1>{form.data.name}</h1>
          <p>
            {new Intl.DateTimeFormat("es-EC", { dateStyle: "long", timeStyle: "short" }).format(
              new Date(submission.data.created_at),
            )}
            {submission.data.source_path ? ` · Origen: ${submission.data.source_path}` : ""}
            {` · Idioma: ${submission.data.locale.toUpperCase()}`}
          </p>
        </div>

        <div className={styles.headerActions}>
          {mailtoHref ? (
            <a className={styles.primaryLink} href={mailtoHref}>
              <Mail size={16} aria-hidden="true" />
              Responder por correo
            </a>
          ) : null}
          <Link className={styles.secondaryLink} href="/admin/respuestas">
            Volver a respuestas
          </Link>
        </div>
      </header>

      <div className={styles.form}>
        <div className={styles.mainColumn}>
          <section className={styles.card}>
            <h2>Información enviada</h2>
            <dl className={styles.facts}>
              {fields.data.map((field) => (
                <div key={field.id}>
                  <dt>{field.label_es}</dt>
                  <dd>{showValue(field)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className={styles.sideColumn}>
          <form action={updateDynamicSubmission} className={styles.card}>
            <input type="hidden" name="id" value={id} />
            <h3>Gestión del lead</h3>
            <div className={styles.fields}>
              <label className={styles.field}>
                <span>Estado</span>
                <select name="status" defaultValue={submission.data.status}>
                  <option value="new">Nueva</option>
                  <option value="read">Leída</option>
                  <option value="archived">Archivada</option>
                  <option value="spam">Spam</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Notas internas</span>
                <textarea name="notes" defaultValue={submission.data.admin_notes ?? ""} />
              </label>
            </div>
            <button className={styles.smallButton} type="submit" style={{ marginTop: 14 }}>
              Guardar gestión
            </button>
          </form>

          {notification.data ? (
            <section className={styles.card}>
              <h3>Aviso por correo</h3>
              <p>
                <span className={styles.status} data-status={notification.data.status}>
                  {notification.data.status}
                </span>
              </p>
              <small>{notification.data.recipients.join(", ")}</small>
              {notification.data.last_error ? <p>{notification.data.last_error}</p> : null}
              {notification.data.status !== "sent" ? (
                <form action={retryDynamicFormNotification}>
                  <input type="hidden" name="submissionId" value={id} />
                  <button className={styles.smallButton} type="submit" style={{ marginTop: 12 }}>
                    Reintentar aviso
                  </button>
                </form>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
