import type { CSSProperties } from "react";

import styles from "./members.module.css";

/**
 * Circular SVG progress ring (used for the 4-step organization profile).
 * Keeps the numeric label visible and exposes an accessible description via role="img".
 */
export function ProgressRing({
  percent,
  center,
  label,
}: {
  percent: number;
  center: string;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      className={styles.ring}
      role="img"
      aria-label={label}
      style={{ "--ring-p": clamped } as CSSProperties}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="18" className={styles.ringTrack} />
        <circle cx="22" cy="22" r="18" pathLength={100} className={styles.ringValue} />
      </svg>
      <b aria-hidden="true">{center}</b>
    </div>
  );
}
