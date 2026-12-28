import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm/ForgotPasswordForm";

export const metadata = {
  title: "Recuperar contraseña | SIGUE Network",
  description: "Restablece tu contraseña de SIGUE Network",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      headingId="forgot-heading"
      eyebrow="Recuperación de acceso"
      title="Restablece tu"
      accent="contraseña"
      subtitle="Te enviaremos un enlace seguro a tu correo electrónico para recuperar el acceso a tu espacio."
    >
      <ForgotPasswordForm embedded />
    </AuthShell>
  );
}
