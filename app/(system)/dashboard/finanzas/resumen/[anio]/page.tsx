import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getMemberLocale } from "@/lib/members/locale";
import { canEdit, INCOME_SOURCES } from "@/lib/members/organization";
import { parseYear } from "@/lib/members/finance";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace, listFinanceYears, whenAvailable } from "@/lib/members/workspace-queries";

import { MemberForm } from "../../../MemberForm";
import styles from "../../../members.module.css";
import { TextField } from "../../../organizacion/fields";
import { saveFinanceYear } from "../../../workspace-actions";

type Props = { params: Promise<{ anio: string }> };

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).finances.summary} | SIGUE Network` };
}

export default async function FinanceYearPage({ params }: Props) {
  const [{ anio }, locale, workspace] = await Promise.all([params, getMemberLocale(), getWorkspace()]);
  const year = parseYear(anio, 0);
  if (!year) notFound();
  if (workspace.state !== "ready" || !canEdit(workspace.role)) redirect(`/dashboard/finanzas?anio=${year}`);
  const years = await whenAvailable(() => listFinanceYears(workspace.organization.id));
  if (!years) redirect("/dashboard/finanzas");
  const summary = years.find((item) => item.year === year) ?? null;
  const text = workspaceCopy(locale);
  const t = text.finances;
  const currency = workspace.organization.budget_currency;
  const amount = (name: string, labelText: string, value: number | null | undefined, hint?: string) =>
    <TextField name={name} label={`${labelText} (${currency})`} hint={hint} value={value} inputMode="decimal" />;

  return <main className={styles.content}>
    <Link href={`/dashboard/finanzas?anio=${year}`} className={styles.textLink}>← {t.title}</Link>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>{workspace.organization.name}</p>
      <h1>{t.summary} {year}</h1>
      <p>{t.summaryIntro}</p>
    </section>
    <section className={styles.panel}>
      <MemberForm action={saveFinanceYear} submitLabel={text.save} pendingLabel={text.saving}>
        <input type="hidden" name="year" value={year} />
        <div className={styles.formStack}>
          <div className={styles.formGrid}>
            {amount("budget_total", t.fields.budget_total, summary?.budget_total)}
            {amount("reserves", t.fields.reserves, summary?.reserves, t.fields.reservesHelp)}
          </div>
          <fieldset className={styles.choiceGroup}>
            <legend className={styles.fieldLabel}>{t.fields.income} ({currency})</legend>
            <div className={styles.formGrid}>
              {INCOME_SOURCES.map((source) => <TextField key={source.value} name={`income_${source.value}`} label={source[locale]} value={summary?.income?.[source.value]} inputMode="decimal" />)}
            </div>
          </fieldset>
          <fieldset className={styles.choiceGroup}>
            <legend className={styles.fieldLabel}>{t.byCategory} ({currency})</legend>
            <div className={styles.formGrid}>
              {amount("expense_programs", t.fields.expense_programs, summary?.expense_programs)}
              {amount("expense_admin", t.fields.expense_admin, summary?.expense_admin)}
              {amount("expense_fundraising", t.fields.expense_fundraising, summary?.expense_fundraising)}
            </div>
          </fieldset>
          <TextField name="notes" label={t.fields.notes} value={summary?.notes} multiline maxLength={1000} />
        </div>
      </MemberForm>
    </section>
  </main>;
}
