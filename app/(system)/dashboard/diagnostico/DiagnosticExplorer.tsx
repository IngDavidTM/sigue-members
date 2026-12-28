"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

import { memberCopy } from "@/lib/members/copy";
import { LEVELS, scoreLevel } from "@/lib/members/diagnostic";
import { SIGUE_AXES, type MemberLocale } from "@/lib/members/recordings";
import type { SigueAxis } from "@/types/supabase";

import { RadarChart } from "../charts";
import styles from "../members.module.css";

export type AxisAdviceItem = {
  axis: SigueAxis;
  score: number | null;
  previousScore: number | null;
  title: string;
  body: string;
  programHref: string;
  programLabel: string;
};

export function DiagnosticExplorer({
  organizationName,
  overall,
  items,
  radarLabel,
  legend,
  locale,
  editable,
  hasDraft,
  retakeLabel,
  continueLabel,
  overallLabel,
}: {
  organizationName: string;
  overall: number | null;
  items: AxisAdviceItem[];
  radarLabel: string;
  legend?: { current: string; previous: string };
  locale: MemberLocale;
  editable: boolean;
  hasDraft: boolean;
  retakeLabel: string;
  continueLabel: string;
  overallLabel: string;
}) {
  const copy = memberCopy(locale);
  // Default selection: the weakest scored axis so the team immediately sees its top priority.
  const defaultAxis =
    [...items]
      .filter((item) => item.score !== null)
      .sort((a, b) => (a.score ?? 5) - (b.score ?? 5))[0]?.axis ?? "impactar";

  const [selectedAxis, setSelectedAxis] = useState<SigueAxis>(defaultAxis);
  const current = items.find((item) => item.axis === selectedAxis) ?? items[0];
  const currentMeta = SIGUE_AXES.find((axis) => axis.id === current.axis) ?? SIGUE_AXES[0];

  const radarPoints = items.map((item) => {
    const meta = SIGUE_AXES.find((axis) => axis.id === item.axis)!;
    return { id: item.axis, label: meta[locale], letter: meta.letter, score: item.score };
  });

  const previousPoints = items.some((item) => item.previousScore !== null)
    ? items.map((item) => {
        const meta = SIGUE_AXES.find((axis) => axis.id === item.axis)!;
        return { id: item.axis, label: meta[locale], letter: meta.letter, score: item.previousScore };
      })
    : null;

  return (
    <div className={styles.twoColGrid}>
      <section className={styles.panel}>
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>{copy.diagnosticUi.scaleNote}</p>
            <h2>{organizationName}</h2>
          </div>
          {overall !== null ? (
            <span className={styles.pill}>{overallLabel}: {overall.toFixed(1)} / 5</span>
          ) : null}
        </div>

        <RadarChart
          points={radarPoints}
          previous={previousPoints}
          label={radarLabel}
          legend={legend}
          activeId={selectedAxis}
          onSelect={(id) => setSelectedAxis(id as SigueAxis)}
        />

        <div className={styles.diagnosticAxisList}>
          {items.map((item) => {
            const meta = SIGUE_AXES.find((axis) => axis.id === item.axis)!;
            const pct = item.score !== null ? Math.round((item.score / 5) * 100) : 0;
            const active = item.axis === selectedAxis;
            return (
              <button
                key={item.axis}
                type="button"
                aria-pressed={active}
                className={styles.diagnosticAxisBtn}
                onClick={() => setSelectedAxis(item.axis)}
                style={{ "--axis": meta.color, "--tint": meta.tint, "--v": `${pct}%` } as CSSProperties}
              >
                <span className={styles.axisLetter} data-axis={item.axis} aria-hidden="true">
                  {meta.letter}
                </span>
                <span>{meta[locale]}</span>
                {item.score !== null ? (
                  <span className={styles.levelTag} data-score={scoreLevel(item.score)}>
                    {LEVELS[scoreLevel(item.score)][locale]}
                  </span>
                ) : (
                  <span />
                )}
                <strong>
                  {item.score !== null ? `${item.score.toFixed(1)} / 5` : "—"}
                  {item.previousScore !== null && item.score !== null ? (
                    <small>
                      {" "}
                      {item.score > item.previousScore ? "▲" : item.score < item.previousScore ? "▼" : "="}
                    </small>
                  ) : null}
                </strong>
              </button>
            );
          })}
        </div>

        {editable ? (
          <div className={styles.tileFooter}>
            <Link href="/dashboard/diagnostico?responder=1" className={styles.outlineButton}>
              {hasDraft ? continueLabel : retakeLabel}
            </Link>
          </div>
        ) : null}
      </section>

      <article className={styles.nextStepPanel} aria-live="polite">
        <p className={styles.eyebrow}>
          {currentMeta.letter} · {currentMeta[locale]} · {copy.diagnosticUi.suggestedRoute}
        </p>
        <h2>{current.title}</h2>
        <p>{current.body}</p>

        <div className={styles.nextStepActions}>
          <Link href={`/dashboard/recursos?eje=${current.axis}`} className={styles.nextStepBtn}>
            {copy.diagnosticUi.resourcesCta}
          </Link>
          <Link href={`/dashboard/webinars?eje=${current.axis}`} className={styles.nextStepBtn}>
            {copy.diagnosticUi.webinarsCta}
          </Link>
          {current.axis === "unir" ? (
            <Link href="/dashboard/directorio?eje=unir" className={styles.nextStepBtn}>
              {copy.diagnosticUi.directoryCta}
            </Link>
          ) : null}
          <Link href={`/${locale}${current.programHref}`} className={styles.nextStepBtn}>
            {current.programLabel}
          </Link>
        </div>

        <div className={styles.nextStepCut}>
          <strong>{copy.diagnosticUi.accompanimentTitle}</strong>
          <p>{copy.diagnosticUi.accompanimentBody}</p>
        </div>
      </article>
    </div>
  );
}
