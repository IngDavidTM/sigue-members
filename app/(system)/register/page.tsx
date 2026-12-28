import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm/RegisterForm";

export const metadata = {
  title: "Regístrate | SIGUE Network",
  description: "Crea una nueva cuenta en SIGUE Network",
};

export default function RegisterPage() {
  return (
    <AuthShell
      headingId="register-heading"
      eyebrow="Nueva cuenta · Red SIGUE"
      title="Únete a"
      accent="SIGUE Network"
      subtitle="Crea tu cuenta para registrar tu organización, acceder a herramientas prácticas y conectar con la red."
    >
      <RegisterForm embedded />
    </AuthShell>
  );
}
