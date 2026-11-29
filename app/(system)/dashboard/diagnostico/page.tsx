import Link from "next/link";

import { RadarChart } from "../charts";
import {
  answeredCount, AXIS_INTRO, axisScores, DIAGNOSTIC_QUESTIONS, LEVELS, recommendations, SCALE, scoreLevel,
} from "@/lib/members/diagnostic";
import { financeIndicators, yearSpending } from "@/lib/members/finance";
import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { axisLabel, SIGUE_AXES } from "@/lib/members/recordings";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace, listDiagnostics, listExpenses, listFinanceYears, splitDiagnostics, whenAvailable } from "@/lib/members/workspace-queries";

import { MemberForm } from "../MemberForm";
import styles from "../members.module.css";
import { discardDiagnostic, saveDiagnostic } from "../workspace-actions";
import { WorkspaceGate } from "../WorkspaceGate";

type Props = { searchParams: Promise<{ responder?: string; saved?: string; done?: string }> };

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).diagnostic.title} | SIGUE Network` };
}

export default async function DiagnosticPage({ searchParams }: Props) {
  const [locale, workspace, query] = await Promise.all([getMemberLocale(), getWorkspace(), searchParams]);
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
    return <main className={styles.content}>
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
        {SIGUE_AXES.map((axis) => <section key={axis.id} className={styles.panel} aria-labelledby={`axis-${axis.id}`}>
          <h2 id={`axis-${axis.id}`}><span className={styles.axisLetter} data-axis={axis.id} aria-hidden="true">{axis.letter}</span> {axis[locale]}</h2>
          <p className={styles.muted}>{AXIS_INTRO[axis.id][locale]}</p>
          {DIAGNOSTIC_QUESTIONS.filter((question) => question.axis === axis.id).map((question, index) => <fieldset key={question.id} className={styles.question} data-field={question.id}>
            <legend>{index + 1}. {question.text[locale]}</legend>
            <div className={styles.scale}>
              {SCALE.map((option) => <label key={option.value}>
                <input type="radio" name={question.id} value={option.value} defaultChecked={answers[question.id] === option.value} />
                <b>{option.value}</b><span>{option.text[locale]}</span>
              </label>)}
            </div>
          </fieldset>)}
        </section>)}
      </MemberForm>
      {draft ? <form action={discardDiagnostic}><button type="submit" className={styles.linkButton}>{t.discard}</button></form> : null}
    </main>;
  }

  const summary = years.find((item) => item.year === year) ?? years[0] ?? null;
  const indicators = summary ? financeIndicators(summary, yearSpending(summary, expenses, summary.year)) : [];
  const advice = latest ? recommendations(latest, indicators) : [];
  const points = (row: typeof latest) => axisScores(row).map((item) => ({ id: item.axis, label: axisLabel(item.axis, locale) ?? item.axis, score: item.score }));

  return <main className={styles.content}>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>{org.name}</p>
      <h1>{t.title}</h1>
      <p>{latest ? t.completedOn(date(latest.completed_at!)) : t.notYetBody}</p>
    </section>
    {query.done ? <p className={styles.notice} role="status">{text.saved}</p> : null}

    {!latest ? <section className={`${styles.panel} ${styles.narrow}`}>
      <h2>{t.notYet}</h2>
      <p className={styles.muted}>{t.intro}</p>
      <p className={styles.muted}>{t.proposal}</p>
      {editable ? <Link href="/dashboard/diagnostico?responder=1" className={styles.primaryCta}>{draft ? t.continue : t.start} →</Link> : <p>{t.viewerNote}</p>}
    </section> : <>
      <div className={styles.panelGrid}>
        <section className={styles.panel}>
          <h2>{t.result}</h2>
          <RadarChart points={points(latest)} previous={previous ? points(previous) : null} label={t.radarLabel}
            legend={previous ? { current: date(latest.completed_at!), previous: `${t.previous} (${date(previous.completed_at!)})` } : undefined} />
        </section>
        <section className={styles.panel}>
          <h2>{t.overall}: {latest.overall?.toFixed(1) ?? "—"} / 5</h2>
          <ul className={styles.scoreList}>
            {axisScores(latest).map(({ axis, score }) => {
              const before = previous?.scores?.[axis];
              return <li key={axis}>
                <span className={styles.axisLetter} data-axis={axis} aria-hidden="true">{SIGUE_AXES.find((item) => item.id === axis)?.letter}</span>
                <span>{axisLabel(axis, locale)}</span>
                <strong>{score?.toFixed(1) ?? "—"}</strong>
                {score !== null ? <span className={styles.levelTag} data-score={scoreLevel(score)}>{LEVELS[scoreLevel(score)][locale]}</span> : null}
                {before !== undefined && score !== null ? <small>{score > before ? "▲" : score < before ? "▼" : "="} {before.toFixed(1)}</small> : null}
              </li>;
            })}
          </ul>
          {editable ? <Link href="/dashboard/diagnostico?responder=1" className={styles.textLink}>{draft ? t.continue : t.retake} →</Link> : null}
        </section>
      </div>

      <section aria-labelledby="recommendations">
        <h2 id="recommendations">{t.recommendations}</h2>
        {advice.length ? <div className={styles.recommendationGrid}>
          {advice.map((item) => <article key={item.id} className={styles.recommendation}>
            {item.axis ? <span className={styles.axisTag} data-axis={item.axis}>{axisLabel(item.axis, locale)}</span> : null}
            <h3>{item.title[locale]}</h3>
            <p>{item.body[locale]}</p>
            <div className={styles.recommendationLinks}>
              <Link href={item.link.href.startsWith("/dashboard") ? item.link.href : `/${locale}${item.link.href}`} className={styles.textLink}>{item.link.label[locale]} →</Link>
              {item.secondary ? <Link href={item.secondary.href} className={styles.textLink}>{item.secondary.label[locale]} →</Link> : null}
            </div>
          </article>)}
        </div> : <p className={styles.empty}>{t.recommendationsEmpty}</p>}
      </section>

      {completed.length > 1 ? <section className={styles.panel}>
        <h2>{t.history}</h2>
        <ul className={styles.historyList}>{completed.map((row) => <li key={row.id}>
          <span>{date(row.completed_at!)}</span>
          <small>{SIGUE_AXES.map((axis) => `${axis.letter} ${row.scores?.[axis.id]?.toFixed(1) ?? "—"}`).join(" · ")} · {t.overall} {row.overall?.toFixed(1) ?? "—"}</small>
        </li>)}</ul>
      </section> : null}
    </>}
  </main>;
}
