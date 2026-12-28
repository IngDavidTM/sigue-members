import { AuthShell } from "@/components/auth/AuthShell";
import { UpdatePasswordForm } from "@/components/auth/UpdatePasswordForm/UpdatePasswordForm";

export const metadata = {
  title: "Nueva contraseña | SIGUE Network",
  description: "Establece tu nueva contraseña para acceder a SIGUE Network",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      headingId="reset-heading"
      eyebrow="Seguridad de cuenta"
      title="Elige una nueva"
      accent="contraseña"
      subtitle="Usa al menos 10 caracteres combinando letras y números para proteger el acceso de tu organización."
    >
      <UpdatePasswordForm embedded />
    </AuthShell>
  );
}
