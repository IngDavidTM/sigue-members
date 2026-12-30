import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/AuthShell";
import sharedStyles from "@/components/auth/AuthShared.module.css";
import { hashInvitationToken } from "@/lib/auth/invitations";
import { ROLE_CATEGORY_META } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { AcceptInvitationForm } from "./AcceptInvitationForm";

export const metadata: Metadata = {
  title: "Invitación | SIGUE Network",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

async function loadInvitationDetails(token: string) {
  if (!token || token.length < 20 || token.length > 200) {
    return { error: "El enlace de invitación no tiene un formato válido." } as const;
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "El servicio de invitaciones no está disponible en este momento." } as const;
  }

  try {
    const adminClient = createAdminClient();
    const tokenHash = hashInvitationToken(token);
    const { data: invitation } = await adminClient
      .from("user_invitations")
      .select("id,email,full_name,rbac_role_id,custom_message,invited_by,expires_at,accepted_at,revoked_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!invitation) {
      return { error: "Esta invitación no existe o fue reemplazada por una nueva." } as const;
    }
    if (invitation.revoked_at) {
      return { error: "Esta invitación fue revocada por el administrador." } as const;
    }
    if (invitation.accepted_at) {
      return { error: "Esta invitación ya fue aceptada. Puedes iniciar sesión normalmente." } as const;
    }
    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      return { error: "Esta invitación expiró. Pide al administrador que envíe una nueva." } as const;
    }

    const [roleRes, inviterRes] = await Promise.all([
      adminClient
        .from("rbac_roles")
        .select("name,description,category")
        .eq("id", invitation.rbac_role_id)
        .maybeSingle(),
      invitation.invited_by
        ? adminClient
            .from("profiles")
            .select("full_name,email")
            .eq("id", invitation.invited_by)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (!roleRes.data) {
      return { error: "El rol asociado a esta invitación ya no está disponible." } as const;
    }

    const meta = ROLE_CATEGORY_META[roleRes.data.category];
    return {
      invitation: {
        email: invitation.email,
        fullName: invitation.full_name ?? "",
        roleName: roleRes.data.name,
        roleDescription: roleRes.data.description,
        categoryLabel: meta.label,
        invitationNoun: meta.invitationNoun,
        customMessage: invitation.custom_message,
        inviterName:
          inviterRes.data?.full_name?.trim() ||
          inviterRes.data?.email ||
          "Equipo SIGUE Network",
      },
    } as const;
  } catch {
    return { error: "No pudimos validar tu invitación en este momento. Intenta de nuevo." } as const;
  }
}

export default async function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const loaded = await loadInvitationDetails(token);
  const errorMessage = "error" in loaded ? loaded.error : null;
  const invitationData = "invitation" in loaded ? loaded.invitation : null;

  let signedInEmail: string | null = null;
  if (invitationData && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      signedInEmail = user?.email ?? null;
    } catch {
      signedInEmail = null;
    }
  }

  return (
    <AuthShell
      eyebrow="Invitación SIGUE Network"
      title={invitationData ? "Te invitaron a unirte a" : "Enlace de"}
      accent={invitationData ? "SIGUE Network" : "invitación"}
      subtitle={
        invitationData
          ? `${invitationData.inviterName} te invitó como ${invitationData.invitationNoun} (${invitationData.roleName}).`
          : "Revisa el estado de tu enlace o solicita uno nuevo al administrador."
      }
      headingId="invitation-heading"
    >
      {errorMessage || !invitationData ? (
        <div className={sharedStyles.form}>
          <div className={sharedStyles.errorMessage} role="alert">
            {errorMessage}
          </div>
          <p className={sharedStyles.footerText}>
            <Link href="/login" className={sharedStyles.link}>
              Ir a iniciar sesión
            </Link>
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "18px" }}>
          <div
            style={{
              padding: "14px 16px",
              borderRadius: "14px",
              border: "1px solid #e7def4",
              background: "#f8f4fd",
              display: "grid",
              gap: "6px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: "#ef1351",
                  color: "#fff",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                {invitationData.categoryLabel}
              </span>
              <strong style={{ color: "#501f76", fontSize: "0.95rem" }}>
                {invitationData.roleName}
              </strong>
            </div>
            {invitationData.roleDescription ? (
              <p style={{ margin: 0, fontSize: "0.86rem", color: "#501f76", lineHeight: 1.5 }}>
                {invitationData.roleDescription}
              </p>
            ) : null}
            {invitationData.customMessage ? (
              <blockquote
                style={{
                  margin: "6px 0 0",
                  padding: "8px 12px",
                  borderLeft: "3px solid #ef1351",
                  background: "#fff",
                  borderRadius: "0 10px 10px 0",
                  fontSize: "0.86rem",
                  color: "#4a154b",
                }}
              >
                “{invitationData.customMessage}”
              </blockquote>
            ) : null}
          </div>

          <AcceptInvitationForm
            token={token}
            invitedEmail={invitationData.email}
            defaultFullName={invitationData.fullName}
            signedInEmail={signedInEmail}
            roleName={invitationData.roleName}
            categoryLabel={invitationData.categoryLabel}
          />
        </div>
      )}
    </AuthShell>
  );
}
