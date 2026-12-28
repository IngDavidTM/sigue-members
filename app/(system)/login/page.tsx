import Image from "next/image";
import Link from "next/link";

import { LoginForm } from "@/components/auth/LoginForm/LoginForm";
import { safeNextPath } from "@/lib/auth/next-path";

import styles from "./page.module.css";

export const metadata = {
  title: "Iniciar sesión | SIGUE Network",
  description: "Accede al área de miembros de SIGUE Network",
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <main className={styles.main}>
      <section className={styles.card} aria-labelledby="login-heading">
        <div className={styles.cardInner}>
          <div className={styles.brandBar}>
            <Link href="/es" className={styles.brandLink}>
              <Image src="/images/home-2026/logo-transparent.png" alt="" width={28} height={34} />
              <span>SIGUE Network</span>
            </Link>
            <Link href="/es" className={styles.backLink}>
              Volver al inicio
            </Link>
          </div>

          <span className={styles.kicker}>Área de miembros</span>

          <div>
            <h1 id="login-heading" className={styles.heading}>
              Inicia sesión en tu espacio
            </h1>
            <p className={styles.subtitle}>
              Consulta webinars grabados, biblioteca de recursos, agenda, directorio y el avance de tu organización.
            </p>
          </div>

          <LoginForm next={safeNextPath(next)} embedded />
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
        <figcaption className={styles.caption}>
          <span className={styles.captionDot} aria-hidden="true" />
          <span>Comunidad SIGUE Network</span>
        </figcaption>
      </figure>
    </main>
  );
}
