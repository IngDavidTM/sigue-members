"use client";

import { useActionState } from "react";
import Link from "next/link";

import {
  acceptInvitationAndRegister,
  acceptInvitationForSignedInUser,
  type AcceptInvitationState,
} from "./actions";
import sharedStyles from "@/components/auth/AuthShared.module.css";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Input/Input";

type Props = {
  token: string;
  invitedEmail: string;
  defaultFullName: string;
  signedInEmail: string | null;
  roleName: string;
  categoryLabel: string;
};

const initialState: AcceptInvitationState = {};

export function AcceptInvitationForm({
  token,
  invitedEmail,
  defaultFullName,
  signedInEmail,
  roleName,
  categoryLabel,
}: Props) {
  const [signedInState, signedInAction, signedInPending] = useActionState(
    acceptInvitationForSignedInUser,
    initialState,
  );
  const [registerState, registerAction, registerPending] = useActionState(
    acceptInvitationAndRegister,
    initialState,
  );

  const isMatchingSignedIn =
    signedInEmail !== null &&
    signedInEmail.trim().toLowerCase() === invitedEmail.trim().toLowerCase();

  if (isMatchingSignedIn) {
    return (
      <form action={signedInAction} className={sharedStyles.form}>
        <input type="hidden" name="token" value={token} />
        <p style={{ margin: 0, fontSize: "0.95rem", color: "var(--sigue-ink)", lineHeight: 1.55 }}>
          Has iniciado sesión como <strong>{signedInEmail}</strong>. Al aceptar, tu cuenta recibirá el rol{" "}
          <strong>{roleName}</strong> ({categoryLabel}).
        </p>
        {signedInState.error ? (
          <div className={sharedStyles.errorMessage} role="alert">
            {signedInState.error}
          </div>
        ) : null}
        <Button type="submit" disabled={signedInPending}>
          {signedInPending ? "Activando acceso..." : "Aceptar invitación y entrar"}
        </Button>
      </form>
    );
  }

  if (signedInEmail) {
    return (
      <div className={sharedStyles.form}>
        <div className={sharedStyles.errorMessage} role="alert">
          Iniciaste sesión como <strong>{signedInEmail}</strong>, pero esta invitación fue enviada a{" "}
          <strong>{invitedEmail}</strong>. Cierra sesión e ingresa con el correo invitado.
        </div>
        <Link
          href={`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`}
          className={sharedStyles.link}
        >
          Ir a iniciar sesión con {invitedEmail}
        </Link>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      <form action={registerAction} className={sharedStyles.form}>
        <input type="hidden" name="token" value={token} />

        <div>
          <label
            htmlFor="invite-email"
            style={{ display: "block", marginBottom: "6px", fontSize: "0.82rem", fontWeight: 700, color: "var(--sigue-plum)" }}
          >
            Correo invitado
          </label>
          <Input id="invite-email" type="email" value={invitedEmail} readOnly disabled />
        </div>

        <div>
          <label
            htmlFor="invite-name"
            style={{ display: "block", marginBottom: "6px", fontSize: "0.82rem", fontWeight: 700, color: "var(--sigue-plum)" }}
          >
            Nombre completo
          </label>
          <Input
            id="invite-name"
            name="fullName"
            type="text"
            required
            minLength={2}
            maxLength={120}
            defaultValue={defaultFullName}
            placeholder="Tu nombre y apellido"
          />
        </div>

        <div>
          <label
            htmlFor="invite-password"
            style={{ display: "block", marginBottom: "6px", fontSize: "0.82rem", fontWeight: 700, color: "var(--sigue-plum)" }}
          >
            Crea una contraseña (mínimo 10 caracteres)
          </label>
          <Input
            id="invite-password"
            name="password"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Mínimo 10 caracteres"
          />
        </div>

        <div>
          <label
            htmlFor="invite-password-confirm"
            style={{ display: "block", marginBottom: "6px", fontSize: "0.82rem", fontWeight: 700, color: "var(--sigue-plum)" }}
          >
            Confirmar contraseña
          </label>
          <Input
            id="invite-password-confirm"
            name="confirmPassword"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Repite tu contraseña"
          />
        </div>

        {registerState.error ? (
          <div className={sharedStyles.errorMessage} role="alert">
            {registerState.error}
          </div>
        ) : null}

        <Button type="submit" disabled={registerPending}>
          {registerPending ? "Creando acceso..." : `Crear cuenta como ${categoryLabel}`}
        </Button>
      </form>

      <p className={sharedStyles.footerText}>
        ¿Ya tienes una cuenta con <strong>{invitedEmail}</strong>?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`}
          className={sharedStyles.link}
        >
          Inicia sesión aquí
        </Link>
      </p>
    </div>
  );
}
