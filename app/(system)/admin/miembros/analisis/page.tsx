import Link from "next/link";

import { RadarChart } from "@/app/(system)/dashboard/charts";
import { getAdminMembersAnalysis } from "@/lib/content/admin-queries";
import { LEVELS, scoreLevel, type ScoreLevel } from "@/lib/members/diagnostic";
import { financeIndicators, yearSpending } from "@/lib/members/finance";
import { BUDGET_RANGES, ENTITY_TYPES, optionLabel } from "@/lib/members/organization";
import { organizationCopy } from "@/lib/members/organization-copy";
import { SIGUE_AXES } from "@/lib/members/recordings";
import type { OrganizationStatus } from "@/types/supabase";

import styles from "../../content.module.css";

export const metadata = { title: "Análisis de miembros" };

const text = organizationCopy("es");
const statuses: OrganizationStatus[] = ["approved", "submitted", "changes_requested", "draft"];
const levels: ScoreLevel[] = ["initial", "developing", "consolidating", "strong"];

function countBy<T>(items: T[], key: (item: T) => string | null) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = key(item) ?? "Sin dato";
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}

const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

export default async function AdminMembersAnalysisPage() {
  const data = await getAdminMembersAnalysis();
  const header = <header className={styles.pageHeader}>
    <div>
      <span className={styles.eyebrow}>Red SIGUE</span>
      <h1>Análisis de miembros</h1>
      <p>Vista agregada de todas las organizaciones: madurez por eje SIGUE, finanzas y proyectos. Sirve para decidir qué webinars, formaciones o programas hacen falta.</p>
    </div>
    <Link className={styles.secondaryLink} href="/admin/miembros">Volver a la lista</Link>
  </header>;
  if (!data) return <div className={styles.page}>{header}<div className={styles.empty}><h2>Falta aplicar la migración</h2><p>Las tablas de proyectos, finanzas y diagnóstico se crean solas al publicar en main.</p></div></div>;

  const { organizations, latestDiagnostic, latestYear, projects } = data;
  const diagnostics = [...latestDiagnostic.values()];
  const axisStats = SIGUE_AXES.map((axis) => {
    const scores = diagnostics.map((row) => row.scores?.[axis.id]).filter((value): value is number => typeof value === "number");
    const average = scores.length ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 100) / 100 : null;
    const byLevel = Object.fromEntries(levels.map((level) => [level, scores.filter((score) => scoreLevel(score) === level).length])) as Record<ScoreLevel, number>;
    return { axis, average, count: scores.length, byLevel };
  });
  const weakest = axisStats.filter((item) => item.average !== null).sort((a, b) => a.average! - b.average!)[0];

  const finance = [...latestYear.values()].map((year) => financeIndicators(year, yearSpending(year, [], year.year)));
  const values = (id: string) => finance.map((items) => items.find((item) => item.id === id)?.value).filter((value): value is number => value !== undefined);
  const programRatios = values("programRatio");
  const reserveMonths = values("reserveMonths");
  const topIncome = values("topIncome");
  const share = (count: number, total: number) => (total ? `${Math.round((count / total) * 100)} %` : "—");

  const activeProjects = projects.filter((project) => project.status === "active");
  const beneficiaries = projects.reduce((sum, project) => sum + (project.beneficiaries_actual ?? 0), 0);

  return <div className={styles.page}>
    {header}

    <section className={styles.card}>
      <h2>Organizaciones</h2>
      <dl className={styles.facts}>
        <div><dt>Total</dt><dd>{organizations.length}</dd></div>
        {statuses.map((status) => <div key={status}><dt>{text.status[status]}</dt><dd>{organizations.filter((org) => org.status === status).length}</dd></div>)}
        <div><dt>Con diagnóstico completo</dt><dd>{diagnostics.length}</dd></div>
        <div><dt>Con resumen financiero</dt><dd>{latestYear.size}</dd></div>
      </dl>
    </section>

    <div className={styles.detailGrid}>
      <div className={styles.mainColumn}>
        <section className={styles.card}>
          <h2>Madurez promedio por eje SIGUE</h2>
          {diagnostics.length ? <>
            <p>Promedio del último diagnóstico de {diagnostics.length} {diagnostics.length === 1 ? "organización" : "organizaciones"}, escala 1 a 5.{weakest ? ` El eje más débil de la red es «${weakest.axis.es}» (${weakest.average!.toFixed(1)}): buen candidato para el próximo webinar o formación.` : ""}</p>
            <RadarChart label="Promedio de la red por eje SIGUE, de 1 a 5" points={axisStats.map((item) => ({ id: item.axis.id, label: item.axis.es, score: item.average }))} />
            <div className={styles.tableWrap}><table className={styles.table}>
              <thead><tr><th>Eje</th><th>Promedio</th>{levels.map((level) => <th key={level}>{LEVELS[level].es}</th>)}</tr></thead>
              <tbody>{axisStats.map((item) => <tr key={item.axis.id}>
                <td><strong>{item.axis.es}</strong></td>
                <td>{item.average?.toFixed(2) ?? "—"}</td>
                {levels.map((level) => <td key={level}>{item.byLevel[level]}</td>)}
              </tr>)}</tbody>
            </table></div>
          </> : <p>Ninguna organización ha completado el diagnóstico todavía.</p>}
        </section>

        <section className={styles.card}>
          <h2>Finanzas (último año de cada organización)</h2>
          {latestYear.size ? <dl className={styles.facts}>
            <div><dt>Gasto en programas (mediana)</dt><dd>{median(programRatios) === null ? "—" : `${median(programRatios)} %`}</dd></div>
            <div><dt>Por debajo del 65 % en programas</dt><dd>{programRatios.filter((value) => value < 65).length} de {programRatios.length}</dd></div>
            <div><dt>Menos de 3 meses de reserva</dt><dd>{reserveMonths.filter((value) => value < 3).length} de {reserveMonths.length} ({share(reserveMonths.filter((value) => value < 3).length, reserveMonths.length)})</dd></div>
            <div><dt>Dependen de una fuente (&gt; 50 %)</dt><dd>{topIncome.filter((value) => value > 50).length} de {topIncome.length} ({share(topIncome.filter((value) => value > 50).length, topIncome.length)})</dd></div>
          </dl> : <p>Sin resúmenes financieros todavía. Los porcentajes del registro (paso Finanzas) están en la ficha de cada organización.</p>}
        </section>
      </div>

      <aside className={styles.sideColumn}>
        <section className={styles.card}>
          <h2>Proyectos</h2>
          <dl className={styles.facts}>
            <div><dt>Total</dt><dd>{projects.length}</dd></div>
            <div><dt>Activos</dt><dd>{activeProjects.length}</dd></div>
            <div><dt>Personas beneficiadas (real, suma)</dt><dd>{new Intl.NumberFormat("es-CO").format(beneficiaries)}</dd></div>
            {SIGUE_AXES.map((axis) => <div key={axis.id}><dt>Eje {axis.es}</dt><dd>{projects.filter((project) => project.sigue_axis === axis.id).length}</dd></div>)}
          </dl>
        </section>
        <section className={styles.card}>
          <h2>Por país</h2>
          <dl className={styles.facts}>{countBy(organizations, (org) => org.country).map(([country, count]) => <div key={country}><dt>{country}</dt><dd>{count}</dd></div>)}</dl>
        </section>
        <section className={styles.card}>
          <h2>Por tamaño (presupuesto)</h2>
          <dl className={styles.facts}>{countBy(organizations, (org) => optionLabel(BUDGET_RANGES, org.annual_budget_range, "es")).map(([range, count]) => <div key={range}><dt>{range}</dt><dd>{count}</dd></div>)}</dl>
        </section>
        <section className={styles.card}>
          <h2>Por tipo de entidad</h2>
          <dl className={styles.facts}>{countBy(organizations, (org) => optionLabel(ENTITY_TYPES, org.entity_type, "es")).map(([type, count]) => <div key={type}><dt>{type}</dt><dd>{count}</dd></div>)}</dl>
        </section>
      </aside>
    </div>
  </div>;
}
