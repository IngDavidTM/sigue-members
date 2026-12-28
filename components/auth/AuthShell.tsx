import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import styles from "./AuthShell.module.css";

type AuthShellProps = {
  headingId: string;
  eyebrow: string;
  title: string;
  accent?: string;
  subtitle: string;
  children: ReactNode;
};

export function AuthShell({
  headingId,
  eyebrow,
  title,
  accent,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <main className={styles.main}>
      <section className={styles.card} aria-labelledby={headingId}>
        <div className={styles.cardInner}>
          <div className={styles.brandBar}>
            <Link href="/es" className={styles.brandLink}>
              <Image src="/images/home-2026/logo-transparent.png" alt="" width={28} height={34} priority />
              <span>SIGUE Network</span>
            </Link>
            <Link href="/es" className={styles.backLink}>
              Volver al inicio
            </Link>
          </div>

          <header className={styles.header}>
            <p className={styles.eyebrow}>{eyebrow}</p>
            <h1 id={headingId} className={styles.heading}>
              {title}
              {accent ? <> <em>{accent}</em></> : null}
            </h1>
            <p className={styles.subtitle}>{subtitle}</p>
          </header>

          {children}
        </div>
      </section>

      <figure className={styles.photoPanel}>
        <Image
          src="/images/home-members.avif"
          alt="Encuentro de la comunidad SIGUE Network"
          fill
          priority
          sizes="(max-width: 900px) 100vw, 48vw"
          className={styles.photo}
        />
        <span className={styles.photoFrame} aria-hidden="true" />
        <figcaption className={styles.caption}>
          <span className={styles.captionEyebrow}>
            <span className={styles.captionDot} aria-hidden="true" />
            Comunidad SIGUE Network
          </span>
          <p className={styles.captionQuote}>
            Transformamos comunidades fortaleciendo a quienes las sirven.
          </p>
        </figcaption>
      </figure>
    </main>
  );
}
