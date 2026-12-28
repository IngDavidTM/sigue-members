import Link from "next/link";

import { memberCopy } from "@/lib/members/copy";
import {
  answeredCount, AXIS_INTRO, axisScores, DIAGNOSTIC_QUESTIONS, recommendations, SCALE,
} from "@/lib/members/diagnostic";
import { financeIndicators, yearSpending } from "@/lib/members/finance";
import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { axisLabel, SIGUE_AXES } from "@/lib/members/recordings";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace, listDiagnostics, listExpenses, listFinanceYears, splitDiagnostics, whenAvailable } from "@/lib/members/workspace-queries";
import type { SigueAxis } from "@/types/supabase";

import { MemberForm } from "../MemberForm";
import styles from "../members.module.css";
import { discardDiagnostic, saveDiagnostic } from "../workspace-actions";
import { WorkspaceGate } from "../WorkspaceGate";
import { DiagnosticExplorer, type AxisAdviceItem } from "./DiagnosticExplorer";

type Props = { searchParams: Promise<{ responder?: string; saved?: string; done?: string }> };

const AXIS_ROUTE: Record<SigueAxis, { title: { es: string; en: string }; body: { es: string; en: string }; programHref: string; programLabel: { es: string; en: string } }> = {
  servir: {
    title: { es: "Escuchar mejor a quienes sirves", en: "Listen better to the people you serve" },
    body: {
      es: "Documenta cómo identifican necesidades y quién da seguimiento a las personas atendidas. Un diagnóstico participativo corto ayuda a ajustar un programa este año.",
      en: "Document how you identify needs and who follows up with participants. A short participatory check-in helps adjust a program this year.",
    },
    programHref: "/sigue-consulting",
    programLabel: { es: "SIGUE Consulting", en: "SIGUE Consulting" },
  },
  impactar: {
    title: { es: "Elegir dos indicadores de impacto", en: "Choose two impact indicators" },
    body: {
      es: "Usa una matriz sencilla para definir línea base, meta y una revisión mensual de tu proyecto principal. Registra los resultados en la pestaña Proyectos.",
      en: "Use a simple matrix to set a baseline, target, and monthly review for your main project. Track outcomes in the Projects tab.",
    },
    programHref: "/sigue-tracks",
    programLabel: { es: "SIGUE Tracks", en: "SIGUE Tracks" },
  },
  guiar: {
    title: { es: "Acordar un plan trimestral y gobernanza", en: "Agree on a quarterly plan and governance" },
    body: {
      es: "Traduzcan una prioridad del equipo en tareas con responsables y fechas, formalicen actas de junta e inviertan en la formación del liderazgo.",
      en: "Turn one team priority into tasks with owners and dates, formalize board minutes, and invest in leadership care and training.",
    },
    programHref: "/sigue-academy",
    programLabel: { es: "SIGUE Academy", en: "SIGUE Academy" },
  },
  unir: {
    title: { es: "Mapear aliados del territorio", en: "Map local partners" },
    body: {
      es: "Identifica organizaciones con un objetivo común en tu región y propón una primera conversación o proyecto acotado. El directorio de la red es un buen punto de partida.",
      en: "Identify peer organizations with a shared goal in your region and propose a first conversation or pilot. The member directory is a great place to start.",
    },
    programHref: "/eventos",
    programLabel: { es: "Eventos de la red", en: "Network events" },
  },
  equipar: {
    title: { es: "Revisar herramientas y sostenibilidad", en: "Review tools and sustainability" },
    body: {
      es: "Ordena presupuesto y control de gastos, documenta una práctica clave del equipo y diversifica tus fuentes de ingreso antes de escalar.",
      en: "Keep your budget and expense tracking in order, document a key team process, and diversify income sources before scaling.",
    },
    programHref: "/sigue-consulting",
    programLabel: { es: "SIGUE Consulting", en: "SIGUE Consulting" },
  },
};

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).diagnostic.title} | SIGUE Network` };
}

export default async function DiagnosticPage({ searchParams }: Props) {
  const [locale, workspace, query] = await Promise.all([getMemberLocale(), getWorkspace(), searchParams]);
  const copy = memberCopy(locale);
  const text = workspaceCopy(locale);
  const t = text.diagnostic;
  if (workspace.state !== "ready") return <WorkspaceGate state={workspace.state} title={t.title} text={text} />;
  const org = workspace.organization;
  const year = new Date().getFullYear();
  const data = await whenAvailable(() => Promise.all([listDiagnostics(org.id), listFinanceYears(org.id), listExpenses(org.id, { year })]));
  if (!data) return <WorkspaceGate state="unavailable" title={t.title} text={text} />;
  const [rows, years, expenses] = data;
  const { latest, previous, completed, draft } = splitDiagnostics(rows);
  const editable = canEdit(workspace.role);
  const answering = editable && (Boolean(query.responder) || (!latest && Boolean(draft)) || query.saved);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(iso));

  if (answering) {
    const answers = draft?.answers ?? {};
    return (
      <main className={styles.content}>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>{org.name}</p>
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
          <p className={styles.muted}>{t.proposal}</p>
        </section>
        {query.saved ? <p className={styles.notice} role="status">{text.saved}</p> : null}
        <p className={styles.muted}>{t.answered(answeredCount(answers), DIAGNOSTIC_QUESTIONS.length)} · {t.scaleHelp}</p>
        <MemberForm
          action={saveDiagnostic}
          className={`${styles.form} ${styles.questionnaire}`}
          submitLabel={t.finish}
          pendingLabel={text.saving}
          primaryIntent={{ name: "intent", value: "finish" }}
          secondary={{ label: t.saveDraft, name: "intent", value: "draft" }}
        >
          {SIGUE_AXES.map((axis) => (
            <section key={axis.id} className={styles.panel} aria-labelledby={`axis-${axis.id}`}>
              <h2 id={`axis-${axis.id}`}>
                <span className={styles.axisLetter} data-axis={axis.id} aria-hidden="true">{axis.letter}</span>{" "}
                {axis[locale]}
              </h2>
              <p className={styles.muted}>{AXIS_INTRO[axis.id][locale]}</p>
              {DIAGNOSTIC_QUESTIONS.filter((question) => question.axis === axis.id).map((question, index) => (
                <fieldset key={question.id} className={styles.question} data-field={question.id}>
                  <legend>{index + 1}. {question.text[locale]}</legend>
                  <div className={styles.scale}>
                    {SCALE.map((option) => (
                      <label key={option.value}>
                        <input type="radio" name={question.id} value={option.value} defaultChecked={answers[question.id] === option.value} />
                        <b>{option.value}</b><span>{option.text[locale]}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </section>
          ))}
        </MemberForm>
        {draft ? <form action={discardDiagnostic}><button type="submit" className={styles.linkButton}>{t.discard}</button></form> : null}
      </main>
    );
  }

  const summary = years.find((item) => item.year === year) ?? years[0] ?? null;
  const indicators = summary ? financeIndicators(summary, yearSpending(summary, expenses, summary.year)) : [];
  const advice = latest ? recommendations(latest, indicators) : [];
  const financeOrPriorityAdvice = advice.filter((item) => !item.id.startsWith("axis-"));

  const explorerItems: AxisAdviceItem[] = latest
    ? axisScores(latest).map(({ axis, score }) => ({
        axis,
        score,
        previousScore: previous?.scores?.[axis] ?? null,
        title: AXIS_ROUTE[axis].title[locale],
        body: AXIS_ROUTE[axis].body[locale],
        programHref: AXIS_ROUTE[axis].programHref,
        programLabel: AXIS_ROUTE[axis].programLabel[locale],
      }))
    : [];

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>{copy.diagnosticUi.eyebrow} · {org.name}</p>
        <h1>{t.title}</h1>
        <p>{latest ? t.completedOn(date(latest.completed_at!)) : t.notYetBody}</p>
      </section>
      {query.done ? <p className={styles.notice} role="status">{text.saved}</p> : null}

      {!latest ? (
        <section className={`${styles.panel} ${styles.narrow}`}>
          <h2>{t.notYet}</h2>
          <p className={styles.muted}>{t.intro}</p>
          <p className={styles.muted}>{t.proposal}</p>
          {editable ? (
            <div className={styles.tileFooter}>
              <Link href="/dashboard/diagnostico?responder=1" className={styles.primaryCta}>
                {draft ? t.continue : t.start}
              </Link>
            </div>
          ) : (
            <p>{t.viewerNote}</p>
          )}
        </section>
      ) : (
        <>
          <DiagnosticExplorer
            organizationName={org.name}
            overall={latest.overall}
            items={explorerItems}
            radarLabel={t.radarLabel}
            legend={
              previous
                ? { current: date(latest.completed_at!), previous: `${t.previous} (${date(previous.completed_at!)})` }
                : undefined
            }
            locale={locale}
            editable={editable}
            hasDraft={Boolean(draft)}
            retakeLabel={t.retake}
            continueLabel={t.continue}
            overallLabel={t.overall}
          />

          {financeOrPriorityAdvice.length ? (
            <section aria-labelledby="recommendations">
              <h2 id="recommendations">{t.recommendations}</h2>
              <div className={styles.recommendationGrid}>
                {financeOrPriorityAdvice.map((item) => (
                  <article key={item.id} className={styles.recommendation}>
                    {item.axis ? <span className={styles.axisTag} data-axis={item.axis}>{axisLabel(item.axis, locale)}</span> : null}
                    <h3>{item.title[locale]}</h3>
                    <p>{item.body[locale]}</p>
                    <div className={styles.recommendationLinks}>
                      <Link href={item.link.href.startsWith("/dashboard") ? item.link.href : `/${locale}${item.link.href}`} className={styles.textLink}>
                        {item.link.label[locale]} →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {completed.length > 1 ? (
            <section className={styles.panel}>
              <h2>{t.history}</h2>
              <ul className={styles.historyList}>
                {completed.map((row) => (
                  <li key={row.id}>
                    <span>{date(row.completed_at!)}</span>
                    <small>
                      {SIGUE_AXES.map((axis) => `${axis.letter} ${row.scores?.[axis.id]?.toFixed(1) ?? "—"}`).join(" · ")} · {t.overall} {row.overall?.toFixed(1) ?? "—"}
                    </small>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
