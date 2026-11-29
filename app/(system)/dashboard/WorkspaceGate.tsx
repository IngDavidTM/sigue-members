import Link from "next/link";

import type { WorkspaceCopy } from "@/lib/members/workspace-copy";

import styles from "./members.module.css";

/** Shown instead of projects, finances or the assessment when there is no organization yet. */
export function WorkspaceGate({ state, title, text }: { state: "none" | "unavailable"; title: string; text: WorkspaceCopy }) {
  return <main className={styles.content}>
    <section className={styles.hero}><h1>{title}</h1></section>
    {state === "unavailable"
      ? <p className={styles.empty}>{text.pendingMigration}</p>
      : <section className={`${styles.panel} ${styles.narrow}`}>
        <h2>{text.needOrganization.title}</h2>
        <p className={styles.muted}>{text.needOrganization.body}</p>
        <Link href="/dashboard/organizacion" className={styles.primaryCta}>{text.needOrganization.cta} →</Link>
      </section>}
  </main>;
}
