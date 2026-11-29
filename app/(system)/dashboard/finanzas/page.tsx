import Link from "next/link";

import { BarList } from "../charts";
import { EXPENSE_CATEGORIES, financeIndicators, formatMoney, incomeTotal, label, parseYear, yearSpending } from "@/lib/members/finance";
import { getMemberLocale } from "@/lib/members/locale";
import { canEdit, INCOME_SOURCES, optionLabel } from "@/lib/members/organization";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace, listChangeLog, listExpenses, listFinanceYears, listProjects, whenAvailable } from "@/lib/members/workspace-queries";

import { MemberForm } from "../MemberForm";
import styles from "../members.module.css";
import { SelectField, TextField } from "../organizacion/fields";
import { addExpense, deleteExpense } from "../workspace-actions";
import { WorkspaceGate } from "../WorkspaceGate";

type Props = { searchParams: Promise<{ anio?: string; saved?: string }> };

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).finances.title} | SIGUE Network` };
}

/** "«Escuela de tareas»", "2026" or the changed fields, from the change log row. */
function describeChange(entry: { table_name: string; record_id: string; action: string; changes: unknown }) {
  const changes = (entry.changes && typeof entry.changes === "object" && !Array.isArray(entry.changes) ? entry.changes : {}) as Record<string, unknown>;
  if (entry.table_name === "organization_finance_years") return entry.record_id;
  const pick = (value: unknown) => (value && typeof value === "object" && "to" in value ? (value as { to: unknown }).to : value);
  const name = pick(changes.name) ?? pick(changes.description);
  const fields = entry.action === "update" ? Object.keys(changes).filter((key) => key !== "name") : [];
  return [typeof name === "string" ? `«${name}»` : null, fields.length ? `(${fields.join(", ")})` : null].filter(Boolean).join(" ");
}

export default async function FinancesPage({ searchParams }: Props) {
  const [locale, workspace, query] = await Promise.all([getMemberLocale(), getWorkspace(), searchParams]);
  const text = workspaceCopy(locale);
  const t = text.finances;
  if (workspace.state !== "ready") return <WorkspaceGate state={workspace.state} title={t.title} text={text} />;
  const org = workspace.organization;
  const thisYear = new Date().getFullYear();
  const year = parseYear(query.anio, thisYear);
  const data = await whenAvailable(() => Promise.all([listFinanceYears(org.id), listExpenses(org.id, { year }), listProjects(org.id), listChangeLog(org.id)]));
  if (!data) return <WorkspaceGate state="unavailable" title={t.title} text={text} />;
  const [years, expenses, projects, log] = data;
  const summary = years.find((item) => item.year === year) ?? null;
  const spending = yearSpending(summary, expenses, year);
  const indicators = financeIndicators(summary, spending);
  const currency = org.budget_currency;
  const money = (value: number | null | undefined) => formatMoney(value, currency, locale) ?? text.none;
  const editable = canEdit(workspace.role);
  const yearOptions = [...new Set([thisYear, thisYear - 1, thisYear - 2, ...years.map((item) => item.year), year])].sort((a, b) => b - a);
  const projectName = new Map(projects.map((project) => [project.id, project.name]));
  const byProject = new Map<string, number>();
  for (const expense of expenses) byProject.set(expense.project_id ?? "", (byProject.get(expense.project_id ?? "") ?? 0) + Number(expense.amount));
  const date = (iso: string, withTime = false) => new Intl.DateTimeFormat(locale, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
  const income = incomeTotal(summary);

  return <main className={styles.content}>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>{org.name}</p>
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
    </section>
    {query.saved ? <p className={styles.notice} role="status">{text.saved}</p> : null}

    <div className={styles.sectionHeading}>
      <nav className={styles.filters} aria-label={t.year}>
        {yearOptions.map((option) => <Link key={option} href={`/dashboard/finanzas?anio=${option}`} className={styles.filter} aria-current={option === year ? "page" : undefined}>{option}</Link>)}
      </nav>
      <small className={styles.muted}>{t.currency(currency)}</small>
    </div>

    <section aria-labelledby="indicators">
      <h2 id="indicators">{t.indicators} {year}</h2>
      {indicators.length ? <div className={styles.indicatorGrid}>
        {indicators.map((indicator) => {
          const meta = t.indicator[indicator.id];
          return <article key={indicator.id} className={styles.indicatorCard} data-level={indicator.level}>
            <h3>{meta.name}</h3>
            <p className={styles.bigNumber}>{indicator.value}<small> {meta.unit}</small></p>
            <span className={styles.levelTag} data-level={indicator.level}>{t.level[indicator.level]}</span>
            <p className={styles.muted}>{meta.help}</p>
          </article>;
        })}
      </div> : <p className={styles.empty}>{t.indicatorsEmpty}</p>}
    </section>

    <div className={styles.panelGrid}>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}>
          <h2>{t.summary}</h2>
          {editable ? <Link href={`/dashboard/finanzas/resumen/${year}`} className={styles.textLink}>{summary ? t.editSummary : `+ ${t.summary}`}</Link> : null}
        </div>
        {summary ? <dl className={styles.facts}>
          <div><dt>{t.totals.budget}</dt><dd>{money(summary.budget_total)}</dd></div>
          <div><dt>{t.totals.income}</dt><dd>{income ? money(income) : text.none}</dd></div>
          <div><dt>{t.totals.spending}</dt><dd>{money(spending.total)}</dd></div>
          <div><dt>{t.fields.reserves}</dt><dd>{money(summary.reserves)}</dd></div>
        </dl> : <p className={styles.muted}>{t.summaryEmpty}</p>}
        {income ? <>
          <h3>{t.fields.income}</h3>
          <BarList label={t.fields.income} items={Object.entries(summary!.income).sort((a, b) => b[1] - a[1]).map(([source, value]) => ({
            id: source, label: optionLabel(INCOME_SOURCES, source, locale) ?? source, value: Number(value), display: `${money(value)} · ${Math.round((Number(value) / income) * 100)}%`,
          }))} />
        </> : null}
      </section>

      <section className={styles.panel}>
        <h2>{t.byCategory}</h2>
        <p className={styles.muted}>{t.spendingSource[spending.source]}</p>
        {spending.total > 0 ? <BarList label={t.byCategory} items={EXPENSE_CATEGORIES.map((category) => ({
          id: category.value, label: category[locale], value: spending.byCategory[category.value],
          display: `${money(spending.byCategory[category.value])} · ${Math.round((spending.byCategory[category.value] / spending.total) * 100)}%`,
        }))} /> : <p className={styles.muted}>{text.none}</p>}
        {byProject.size ? <>
          <h3>{t.byProject}</h3>
          <BarList label={t.byProject} items={[...byProject].sort((a, b) => b[1] - a[1]).map(([id, value]) => ({
            id: id || "none", label: id ? projectName.get(id) ?? t.noProject : t.noProject, value, display: money(value),
          }))} />
        </> : null}
      </section>
    </div>

    <section id="gastos" className={styles.panel}>
      <div className={styles.sectionHeading}>
        <h2>{t.expenses} {year}</h2>
        <small className={styles.muted}>{t.loggedTotal}: {money(spending.logged.programs + spending.logged.admin + spending.logged.fundraising)}</small>
      </div>
      {editable ? <details className={styles.inlineForm} open={!expenses.length || undefined}>
        <summary>+ {t.addExpense}</summary>
        <MemberForm action={addExpense} submitLabel={t.addExpense} pendingLabel={text.saving}>
          <div className={styles.formGrid}>
            <TextField name="spent_on" label={t.expense.spent_on} type="date" value={year === thisYear ? new Date().toISOString().slice(0, 10) : `${year}-12-31`} required />
            <TextField name="amount" label={`${t.expense.amount} (${currency})`} inputMode="decimal" required />
            <SelectField name="category" label={t.expense.category} options={EXPENSE_CATEGORIES} locale={locale} chooseText={text.choose} required />
            <SelectField name="project_id" label={t.expense.project_id} options={projects.map((project) => ({ value: project.id, es: project.name, en: project.name }))} locale={locale} chooseText={t.noProject} />
          </div>
          <TextField name="description" label={t.expense.description} maxLength={300} />
        </MemberForm>
      </details> : null}
      {expenses.length ? <div className={styles.tableWrap}><table className={styles.table}>
        <thead><tr><th>{t.expense.spent_on}</th><th>{t.expense.description}</th><th>{t.expense.category}</th><th>{t.expense.project_id}</th><th className={styles.numeric}>{t.expense.amount}</th>{editable ? <th><span className={styles.srOnly}>{text.delete}</span></th> : null}</tr></thead>
        <tbody>{expenses.map((expense) => <tr key={expense.id}>
          <td>{date(expense.spent_on)}</td>
          <td>{expense.description ?? "—"}</td>
          <td>{label(EXPENSE_CATEGORIES, expense.category, locale)}</td>
          <td>{expense.project_id ? projectName.get(expense.project_id) ?? "—" : "—"}</td>
          <td className={styles.numeric}>{money(expense.amount)}</td>
          {editable ? <td><form action={deleteExpense}><input type="hidden" name="id" value={expense.id} /><input type="hidden" name="year" value={year} /><button type="submit" className={styles.linkButton}>{text.delete}</button></form></td> : null}
        </tr>)}</tbody>
      </table></div> : <p className={styles.muted}>{t.expensesEmpty}</p>}
    </section>

    <section className={styles.panel}>
      <h2>{t.history}</h2>
      <p className={styles.muted}>{t.historyHelp}</p>
      {log.length ? <ul className={styles.historyList}>{log.map((entry) => <li key={entry.id}>
        <span><strong>{entry.who ?? t.someone}</strong> {t.actions[entry.action]} {t.tables[entry.table_name as keyof typeof t.tables] ?? entry.table_name} {describeChange(entry)}</span>
        <small>{date(entry.changed_at, true)}</small>
      </li>)}</ul> : <p className={styles.muted}>{t.historyEmpty}</p>}
    </section>
  </main>;
}
