import Link from "next/link";

import { AuthShell } from "@/components/auth/AuthShell";
import styles from "@/components/auth/AuthShell.module.css";

export const metadata = { title: "Enlace de acceso inválido | SIGUE Network" };

export default function AuthCodeErrorPage() {
  return (
    <AuthShell
      headingId="auth-error-heading"
      eyebrow="Acceso interrumpido"
      title="No pudimos completar"
      accent="tu acceso"
      subtitle="El enlace puede haber vencido o ya se utilizó. Solicita uno nuevo o vuelve a iniciar sesión para continuar."
    >
      <div className={styles.actionsRow}>
        <Link className={styles.primaryAction} href="/login">
          Iniciar sesión
        </Link>
        <Link className={styles.secondaryAction} href="/forgot-password">
          Solicitar otro enlace
        </Link>
      </div>
    </AuthShell>
  );
}
