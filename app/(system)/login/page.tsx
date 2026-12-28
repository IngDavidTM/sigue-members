import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm/LoginForm";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata = {
  title: "Iniciar sesión | SIGUE Network",
  description: "Accede al área de miembros de SIGUE Network",
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <AuthShell
      headingId="login-heading"
      eyebrow="Área de miembros"
      title="Inicia sesión en"
      accent="tu espacio"
      subtitle="Consulta webinars grabados, biblioteca de recursos, agenda, directorio y el avance de tu organización."
    >
      <LoginForm next={safeNextPath(next)} embedded />
    </AuthShell>
  );
}
