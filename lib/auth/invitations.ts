import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { ROLE_CATEGORY_META, type RoleCategory } from "@/lib/auth/permissions";

export function generateInvitationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashInvitationToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashInvitationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHeaderValue(value: string) {
  return value.replace(/[\r\n\u0000-\u001f]+/g, " ").trim().slice(0, 200);
}

export type SendInvitationEmailParams = {
  invitationId: string;
  toEmail: string;
  recipientName?: string | null;
  inviterName: string;
  roleName: string;
  roleCategory: RoleCategory;
  roleDescription?: string | null;
  customMessage?: string | null;
  acceptUrl: string;
};

export type InvitationEmailResult =
  | { status: "sent"; providerId: string | null }
  | { status: "manual"; reason: string }
  | { status: "failed"; error: string };

export async function sendInvitationEmail(
  params: SendInvitationEmailParams,
): Promise<InvitationEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      status: "manual",
      reason: "RESEND_API_KEY no está configurado; comparte el enlace de invitación manualmente.",
    };
  }

  const categoryMeta = ROLE_CATEGORY_META[params.roleCategory];
  const greeting = params.recipientName?.trim()
    ? `Hola ${params.recipientName.trim()},`
    : "Hola,";
  const subject = sanitizeHeaderValue(
    `Te invitaron a unirte a SIGUE Network como ${categoryMeta.label} (${params.roleName})`,
  );

  const introLine = `${params.inviterName} te invitó a unirte a SIGUE Network como ${categoryMeta.invitationNoun} con el rol "${params.roleName}".`;
  const customNote = params.customMessage?.trim() || "";

  const textParts = [
    greeting,
    "",
    introLine,
    params.roleDescription?.trim() ? `Descripción del rol: ${params.roleDescription.trim()}` : "",
    customNote ? `Mensaje del administrador:\n"${customNote}"` : "",
    "",
    "Acepta tu invitación y activa tu acceso aquí (válido por 14 días):",
    params.acceptUrl,
    "",
    "Si no esperabas esta invitación, puedes ignorar este correo de forma segura.",
    "— Equipo SIGUE Network",
  ].filter(Boolean);

  const html = `
<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f8f4fd;font-family:Heebo,Arial,sans-serif;color:#4a154b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e7def4;border-radius:20px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px;background:linear-gradient(135deg,#5a188d 0%,#501f76 58%,#451a68 100%);color:#ffffff;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#ff7dad;">
            SIGUE Network · Invitación oficial
          </p>
          <h1 style="margin:0;font-size:24px;line-height:1.15;font-weight:900;color:#ffffff;">
            Te invitaron a unirte como ${escapeHtml(categoryMeta.label)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#4a154b;">
            ${escapeHtml(greeting)}
          </p>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#4a154b;">
            <strong>${escapeHtml(params.inviterName)}</strong> te invitó a unirte a <strong>SIGUE Network</strong> como
            <strong>${escapeHtml(categoryMeta.invitationNoun)}</strong> con el rol
            <strong>${escapeHtml(params.roleName)}</strong>.
          </p>
          ${
            params.roleDescription?.trim()
              ? `<p style="margin:0 0 16px;padding:12px 16px;border-radius:12px;background:#f8f4fd;border:1px solid #e7def4;font-size:14px;line-height:1.55;color:#501f76;">
                  <strong>Alcance del rol:</strong> ${escapeHtml(params.roleDescription.trim())}
                </p>`
              : ""
          }
          ${
            customNote
              ? `<blockquote style="margin:0 0 20px;padding:12px 16px;border-left:4px solid #ef1351;background:#fff5f8;border-radius:0 12px 12px 0;font-size:14px;line-height:1.55;color:#4a154b;">
                  ${escapeHtml(customNote).replaceAll("\n", "<br>")}
                </blockquote>`
              : ""
          }
          <p style="margin:24px 0;">
            <a href="${escapeHtml(params.acceptUrl)}" style="display:inline-block;padding:14px 26px;border-radius:12px;background:#ef1351;color:#ffffff;font-size:15px;font-weight:800;text-decoration:none;">
              Aceptar invitación y activar acceso
            </a>
          </p>
          <p style="margin:0 0 8px;font-size:13px;line-height:1.55;color:#785b8c;">
            Este enlace es personal, de un solo uso y caduca en 14 días. Si el botón no abre, copia y pega esta dirección en tu navegador:
          </p>
          <p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#5d17eb;">
            ${escapeHtml(params.acceptUrl)}
          </p>
          <hr style="border:0;border-top:1px solid #e7def4;margin:20px 0;" />
          <p style="margin:0;font-size:12px;color:#785b8c;">
            Si no esperabas esta invitación, puedes ignorar este mensaje de forma segura.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "idempotency-key": `user-invitation-${params.invitationId}-${Date.now()}`,
      },
      body: JSON.stringify({
        from: process.env.INVITE_FROM_EMAIL || process.env.FORM_FROM_EMAIL || "SIGUE Network <invitaciones@siguenetwork.org>",
        to: [params.toEmail],
        subject,
        text: textParts.join("\n"),
        html,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const msg = typeof result?.message === "string" ? result.message : `Resend HTTP ${response.status}`;
      return { status: "failed", error: msg.slice(0, 500) };
    }
    return { status: "sent", providerId: typeof result?.id === "string" ? result.id : null };
  } catch (error) {
    return {
      status: "failed",
      error: error instanceof Error ? error.message.slice(0, 500) : "Error de envío de correo",
    };
  }
}
