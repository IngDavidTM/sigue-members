import Link from "next/link";

import { formatMoney, formatNumber, indicatorProgress, label, PROJECT_STATUSES } from "@/lib/members/finance";
import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { axisLabel } from "@/lib/members/recordings";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace, listExpenses, listProjects, whenAvailable } from "@/lib/members/workspace-queries";
import type { ProjectStatus } from "@/types/supabase";

import styles from "../members.module.css";
import { WorkspaceGate } from "../WorkspaceGate";

type Props = { searchParams: Promise<{ estado?: string; saved?: string; deleted?: string }> };

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).projects.title} | SIGUE Network` };
}

export default async function ProjectsPage({ searchParams }: Props) {
  const [locale, workspace, query] = await Promise.all([getMemberLocale(), getWorkspace(), searchParams]);
  const text = workspaceCopy(locale);
  if (workspace.state !== "ready") return <WorkspaceGate state={workspace.state} title={text.projects.title} text={text} />;
  const org = workspace.organization;
  const data = await whenAvailable(() => Promise.all([listProjects(org.id), listExpenses(org.id)]));
  if (!data) return <WorkspaceGate state="unavailable" title={text.projects.title} text={text} />;
  const [projects, expenses] = data;
  const filter = PROJECT_STATUSES.find((status) => status.value === query.estado)?.value as ProjectStatus | undefined;
  const shown = filter ? projects.filter((project) => project.status === filter) : projects;
  const spentBy = new Map<string, number>();
  for (const expense of expenses) if (expense.project_id) spentBy.set(expense.project_id, (spentBy.get(expense.project_id) ?? 0) + Number(expense.amount));
  const editable = canEdit(workspace.role);
  const currency = org.budget_currency;

  return <main className={styles.content}>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>{org.name}</p>
      <h1>{text.projects.title}</h1>
      <p>{text.projects.intro}</p>
    </section>
    {query.saved ? <p className={styles.notice} role="status">{text.saved}</p> : null}
    {query.deleted ? <p className={styles.notice} role="status">{text.deleted}</p> : null}
    {!editable ? <p className={styles.muted}>{text.readOnly}</p> : null}

    <div className={styles.sectionHeading}>
      <nav className={styles.filters} aria-label={text.projects.fields.status}>
        <Link href="/dashboard/proyectos" className={styles.filter} aria-current={!filter ? "page" : undefined}>{text.projects.allStatuses} ({projects.length})</Link>
        {PROJECT_STATUSES.map((status) => <Link key={status.value} href={`/dashboard/proyectos?estado=${status.value}`} className={styles.filter} aria-current={filter === status.value ? "page" : undefined}>
          {status[locale]} ({projects.filter((project) => project.status === status.value).length})
        </Link>)}
      </nav>
      {editable ? <Link href="/dashboard/proyectos/nuevo" className={styles.primaryCta}>+ {text.projects.add}</Link> : null}
    </div>

    {shown.length ? <div className={styles.projectGrid}>
      {shown.map((project) => {
        const progress = indicatorProgress(project);
        const spent = spentBy.get(project.id) ?? 0;
        return <article key={project.id} className={styles.projectCard}>
          <header>
            <span className={styles.axisTag} data-axis={project.sigue_axis ?? undefined}>{axisLabel(project.sigue_axis, locale) ?? text.projects.noAxis}</span>
            <span className={styles.statusBadge} data-status={project.status}>{label(PROJECT_STATUSES, project.status, locale)}</span>
          </header>
          <h2>{editable ? <Link href={`/dashboard/proyectos/${project.id}`}>{project.name}</Link> : project.name}</h2>
          {project.description ? <p className={styles.muted}>{project.description}</p> : null}
          <dl className={styles.facts}>
            <div><dt>{text.projects.fields.budget}</dt><dd>{formatMoney(project.budget, currency, locale) ?? text.none}</dd></div>
            <div><dt>{text.projects.spent}</dt><dd>{formatMoney(spent, currency, locale)}</dd></div>
            <div><dt>{text.projects.beneficiaries}</dt><dd>{project.beneficiaries_actual !== null || project.beneficiaries_target !== null
              ? `${formatNumber(project.beneficiaries_actual ?? 0, locale)} ${text.projects.of} ${formatNumber(project.beneficiaries_target, locale) ?? "—"}`
              : text.none}</dd></div>
          </dl>
          {project.indicator_name ? <div className={styles.indicatorBlock}>
            <span>{project.indicator_name}</span>
            {progress !== null ? <>
              <div className={styles.progressBar} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${text.projects.progress}: ${project.indicator_name}`}><span style={{ width: `${progress}%` }} /></div>
              <small>{formatNumber(project.indicator_current, locale)} / {formatNumber(project.indicator_target, locale)} {project.indicator_unit ?? ""} · {progress}%</small>
            </> : <small>{text.none}</small>}
          </div> : null}
        </article>;
      })}
    </div> : <p className={styles.empty}>{text.projects.empty}</p>}
  </main>;
}
