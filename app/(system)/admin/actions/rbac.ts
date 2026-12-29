"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/authorization";
import {
  generateInvitationToken,
  sendInvitationEmail,
} from "@/lib/auth/invitations";
import {
  normalizeRolePermissions,
  validateRolePayload,
} from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getURL } from "@/lib/utils";

export type RbacActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  acceptUrl?: string;
  deliveryStatus?: "sent" | "manual" | "failed";
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createRbacRoleAction(
  _prev: RbacActionState,
  formData: FormData,
): Promise<RbacActionState> {
  const actor = await requireAdmin("roles.manage");

  const parsed = validateRolePayload({
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    category: String(formData.get("category") ?? ""),
    permissions: formData.getAll("permissions").map(String),
  });

  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("rbac_roles").insert({
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    category: parsed.data.category,
    permissions: parsed.data.permissions,
    is_system: false,
    created_by: actor.id,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Ya existe un rol con un nombre o identificador igual. Usa otro nombre." };
    }
    return { error: `No se pudo crear el rol: ${error.message}` };
  }

  revalidatePath("/admin/roles");
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Rol "${parsed.data.name}" creado correctamente.` };
}

export async function updateRbacRoleAction(
  _prev: RbacActionState,
  formData: FormData,
): Promise<RbacActionState> {
  await requireAdmin("roles.manage");

  const roleId = String(formData.get("roleId") ?? "").trim();
  if (!UUID_REGEX.test(roleId)) {
    return { error: "Identificador de rol no válido." };
  }

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("rbac_roles")
    .select("*")
    .eq("id", roleId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { error: "No encontramos ese rol." };
  }

  const requestedCategory = existing.slug === "super-admin"
    ? "admin"
    : existing.slug === "member"
      ? "member"
      : String(formData.get("category") ?? existing.category);

  const parsed = validateRolePayload({
    name: String(formData.get("name") ?? existing.name),
    description: String(formData.get("description") ?? ""),
    category: requestedCategory,
    permissions: formData.getAll("permissions").map(String),
  });

  if (!parsed.ok) {
    return { error: parsed.error };
  }

  let finalPermissions = parsed.data.permissions;
  if (existing.slug === "super-admin") {
    finalPermissions = normalizeRolePermissions("admin", [
      ...finalPermissions,
      "admin.access",
      "users.manage",
      "roles.manage",
      "portal.access",
    ]);
  }

  const { error } = await supabase
    .from("rbac_roles")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      category: parsed.data.category,
      permissions: finalPermissions,
    })
    .eq("id", roleId);

  if (error) {
    return { error: `No se pudo actualizar el rol: ${error.message}` };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/roles");
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Rol "${parsed.data.name}" actualizado.` };
}

export async function deleteRbacRoleAction(formData: FormData): Promise<RbacActionState> {
  await requireAdmin("roles.manage");

  const roleId = String(formData.get("roleId") ?? "").trim();
  if (!UUID_REGEX.test(roleId)) {
    return { error: "Identificador de rol no válido." };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("rbac_roles")
    .select("id,name,is_system")
    .eq("id", roleId)
    .maybeSingle();

  if (!existing) return { error: "Ese rol ya no existe." };
  if (existing.is_system) {
    return { error: "Los roles base del sistema no se pueden eliminar." };
  }

  const [assignedUsers, activeInvites] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("rbac_role_id", roleId),
    supabase
      .from("user_invitations")
      .select("id", { count: "exact", head: true })
      .eq("rbac_role_id", roleId)
      .is("accepted_at", null)
      .is("revoked_at", null),
  ]);

  if ((assignedUsers.count ?? 0) > 0) {
    return {
      error: `Hay ${assignedUsers.count} usuario(s) con este rol. Reasígnalos antes de eliminarlo.`,
    };
  }
  if ((activeInvites.count ?? 0) > 0) {
    return {
      error: `Hay ${activeInvites.count} invitación(es) pendiente(s) con este rol. Revócalas primero.`,
    };
  }

  const { error } = await supabase.from("rbac_roles").delete().eq("id", roleId);
  if (error) {
    return { error: `No se pudo eliminar el rol: ${error.message}` };
  }

  revalidatePath("/admin/roles");
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `Rol "${existing.name}" eliminado.` };
}

export async function assignUserRoleAction(
  _prev: RbacActionState,
  formData: FormData,
): Promise<RbacActionState> {
  const actor = await requireAdmin("users.manage");

  const userId = String(formData.get("userId") ?? "").trim();
  const roleId = String(formData.get("roleId") ?? "").trim();

  if (!UUID_REGEX.test(userId) || !UUID_REGEX.test(roleId)) {
    return { error: "Datos de usuario o rol no válidos." };
  }

  const supabase = await createClient();
  const [targetUserRes, targetRoleRes] = await Promise.all([
    supabase.from("profiles").select("id,email,full_name,rbac_role_id").eq("id", userId).maybeSingle(),
    supabase.from("rbac_roles").select("id,slug,name,category,permissions").eq("id", roleId).maybeSingle(),
  ]);

  if (!targetUserRes.data) return { error: "No encontramos ese usuario." };
  if (!targetRoleRes.data) return { error: "No encontramos el rol seleccionado." };

  const targetRole = targetRoleRes.data;

  if (
    userId === actor.id &&
    (!targetRole.permissions.includes("admin.access") || !targetRole.permissions.includes("users.manage"))
  ) {
    return {
      error: "No puedes quitarte a ti mismo el acceso de administración y gestión de usuarios.",
    };
  }

  // Prevent demoting the last remaining Super Administrador.
  if (targetUserRes.data.rbac_role_id && targetUserRes.data.rbac_role_id !== roleId) {
    const { data: superAdminRole } = await supabase
      .from("rbac_roles")
      .select("id")
      .eq("slug", "super-admin")
      .maybeSingle();

    if (superAdminRole && targetUserRes.data.rbac_role_id === superAdminRole.id) {
      const { count } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("rbac_role_id", superAdminRole.id);

      if ((count ?? 0) <= 1) {
        return {
          error: "Debe permanecer al menos un Super Administrador activo en la plataforma.",
        };
      }
    }
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from("profiles")
    .update({ rbac_role_id: roleId })
    .eq("id", userId);

  if (error) {
    return { error: `No se pudo actualizar el rol: ${error.message}` };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/usuarios");
  revalidatePath("/admin/roles");
  return {
    ok: true,
    message: `Rol de ${targetUserRes.data.full_name?.trim() || targetUserRes.data.email || "usuario"} actualizado a "${targetRole.name}".`,
  };
}

export async function inviteUserAction(
  _prev: RbacActionState,
  formData: FormData,
): Promise<RbacActionState> {
  const actor = await requireAdmin("users.manage");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("fullName") ?? "").trim().slice(0, 120);
  const roleId = String(formData.get("roleId") ?? "").trim();
  const customMessage = String(formData.get("customMessage") ?? "").trim().slice(0, 500);

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { error: "Ingresa un correo electrónico válido." };
  }
  if (!UUID_REGEX.test(roleId)) {
    return { error: "Selecciona un rol válido para la invitación." };
  }

  const supabase = await createClient();
  const { data: role, error: roleError } = await supabase
    .from("rbac_roles")
    .select("id,slug,name,category,description")
    .eq("id", roleId)
    .maybeSingle();

  if (roleError || !role) {
    return { error: "El rol seleccionado no existe." };
  }

  // Revoke any earlier pending invitations for the same email so only the newest link is active.
  await supabase
    .from("user_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .ilike("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null);

  const { rawToken, tokenHash } = generateInvitationToken();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const { data: invitation, error: insertError } = await supabase
    .from("user_invitations")
    .insert({
      email,
      full_name: fullName || null,
      rbac_role_id: role.id,
      token_hash: tokenHash,
      custom_message: customMessage || null,
      invited_by: actor.id,
      delivery_status: "pending",
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (insertError || !invitation) {
    return { error: `No se pudo crear la invitación: ${insertError?.message ?? "error interno"}` };
  }

  const acceptUrl = `${getURL()}/invitacion/${rawToken}`;
  const inviterName = actor.full_name?.trim() || actor.email || "Equipo SIGUE Network";

  const delivery = await sendInvitationEmail({
    invitationId: invitation.id,
    toEmail: email,
    recipientName: fullName || null,
    inviterName,
    roleName: role.name,
    roleCategory: role.category,
    roleDescription: role.description,
    customMessage: customMessage || null,
    acceptUrl,
  });

  await supabase
    .from("user_invitations")
    .update({
      delivery_status: delivery.status,
      delivery_error: delivery.status === "failed" ? delivery.error : delivery.status === "manual" ? delivery.reason : null,
    })
    .eq("id", invitation.id);

  revalidatePath("/admin/usuarios");

  if (delivery.status === "sent") {
    return {
      ok: true,
      deliveryStatus: "sent",
      acceptUrl,
      message: `Invitación enviada por correo a ${email} con el rol "${role.name}".`,
    };
  }

  if (delivery.status === "manual") {
    return {
      ok: true,
      deliveryStatus: "manual",
      acceptUrl,
      message: `Invitación creada para ${email} (${role.name}). El servicio de correo no está configurado en este entorno: copia y comparte el enlace seguro.`,
    };
  }

  return {
    ok: true,
    deliveryStatus: "failed",
    acceptUrl,
    message: `Invitación creada para ${email}, pero falló el envío automático (${delivery.error}). Puedes copiar y compartir el enlace manualmente.`,
  };
}

export async function resendInvitationAction(formData: FormData): Promise<RbacActionState> {
  const actor = await requireAdmin("users.manage");

  const invitationId = String(formData.get("invitationId") ?? "").trim();
  if (!UUID_REGEX.test(invitationId)) {
    return { error: "Invitación no válida." };
  }

  const supabase = await createClient();
  const { data: invitation } = await supabase
    .from("user_invitations")
    .select("id,email,full_name,rbac_role_id,custom_message,accepted_at,revoked_at")
    .eq("id", invitationId)
    .maybeSingle();

  if (!invitation || invitation.accepted_at || invitation.revoked_at) {
    return { error: "Esta invitación ya no está activa." };
  }

  const { data: role } = await supabase
    .from("rbac_roles")
    .select("id,name,category,description")
    .eq("id", invitation.rbac_role_id)
    .maybeSingle();

  if (!role) return { error: "El rol de esta invitación ya no existe." };

  const { rawToken, tokenHash } = generateInvitationToken();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const { error: updateError } = await supabase
    .from("user_invitations")
    .update({
      token_hash: tokenHash,
      expires_at: expiresAt,
      delivery_status: "pending",
      delivery_error: null,
    })
    .eq("id", invitationId);

  if (updateError) {
    return { error: `No se pudo renovar la invitación: ${updateError.message}` };
  }

  const acceptUrl = `${getURL()}/invitacion/${rawToken}`;
  const inviterName = actor.full_name?.trim() || actor.email || "Equipo SIGUE Network";
  const delivery = await sendInvitationEmail({
    invitationId: invitation.id,
    toEmail: invitation.email,
    recipientName: invitation.full_name,
    inviterName,
    roleName: role.name,
    roleCategory: role.category,
    roleDescription: role.description,
    customMessage: invitation.custom_message,
    acceptUrl,
  });

  await supabase
    .from("user_invitations")
    .update({
      delivery_status: delivery.status,
      delivery_error: delivery.status === "failed" ? delivery.error : delivery.status === "manual" ? delivery.reason : null,
    })
    .eq("id", invitationId);

  revalidatePath("/admin/usuarios");
  return {
    ok: true,
    deliveryStatus: delivery.status,
    acceptUrl,
    message:
      delivery.status === "sent"
        ? `Invitación reenviada a ${invitation.email}.`
        : `Enlace renovado para ${invitation.email}. Cópialo y compártelo directamente.`,
  };
}

export async function revokeInvitationAction(formData: FormData): Promise<RbacActionState> {
  await requireAdmin("users.manage");

  const invitationId = String(formData.get("invitationId") ?? "").trim();
  if (!UUID_REGEX.test(invitationId)) {
    return { error: "Invitación no válida." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", invitationId)
    .is("accepted_at", null);

  if (error) {
    return { error: `No se pudo revocar la invitación: ${error.message}` };
  }

  revalidatePath("/admin/usuarios");
  return { ok: true, message: "Invitación revocada." };
}
