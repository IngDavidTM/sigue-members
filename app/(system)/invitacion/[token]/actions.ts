"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { hashInvitationToken } from "@/lib/auth/invitations";
import { canAccessAdminConsole } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type AcceptInvitationState = {
  error?: string;
};

async function loadActiveInvitationByRawToken(rawToken: string) {
  if (!rawToken || rawToken.length < 20 || rawToken.length > 200) {
    return { error: "El enlace de invitación no es válido." } as const;
  }

  const adminClient = createAdminClient();
  const tokenHash = hashInvitationToken(rawToken);

  const { data: invitation, error } = await adminClient
    .from("user_invitations")
    .select("id,email,full_name,rbac_role_id,expires_at,accepted_at,revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !invitation) {
    return { error: "Esta invitación no existe o ya fue reemplazada por una más reciente." } as const;
  }
  if (invitation.revoked_at) {
    return { error: "Esta invitación fue revocada por un administrador." } as const;
  }
  if (invitation.accepted_at) {
    return { error: "Esta invitación ya fue aceptada anteriormente." } as const;
  }
  if (new Date(invitation.expires_at).getTime() <= Date.now()) {
    return { error: "Esta invitación caducó. Solicita una nueva al administrador." } as const;
  }

  const { data: role } = await adminClient
    .from("rbac_roles")
    .select("id,name,slug,category,permissions")
    .eq("id", invitation.rbac_role_id)
    .maybeSingle();

  if (!role) {
    return { error: "El rol asignado a esta invitación ya no está disponible." } as const;
  }

  return { invitation, role } as const;
}

/**
 * Accepts an invitation for an already signed-in user whose verified email matches.
 */
export async function acceptInvitationForSignedInUser(
  _prev: AcceptInvitationState,
  formData: FormData,
): Promise<AcceptInvitationState> {
  const rawToken = String(formData.get("token") ?? "").trim();
  const loaded = await loadActiveInvitationByRawToken(rawToken);
  if ("error" in loaded) return { error: loaded.error };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { error: "Inicia sesión primero con el correo invitado para aceptar." };
  }

  if (user.email.trim().toLowerCase() !== loaded.invitation.email.trim().toLowerCase()) {
    return {
      error: `Esta invitación corresponde a ${loaded.invitation.email}. Cierra sesión e inicia con ese correo.`,
    };
  }

  const adminClient = createAdminClient();
  const now = new Date().toISOString();

  // Atomically mark invitation accepted first so concurrent requests cannot reuse it.
  const { data: claimed, error: claimError } = await adminClient
    .from("user_invitations")
    .update({ accepted_at: now, accepted_by: user.id })
    .eq("id", loaded.invitation.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (claimError || !claimed) {
    return { error: "Esta invitación ya fue utilizada o revocada." };
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({
      rbac_role_id: loaded.role.id,
      ...(loaded.invitation.full_name ? { full_name: loaded.invitation.full_name } : {}),
    })
    .eq("id", user.id);

  if (profileError) {
    return { error: `No se pudo asignar el rol: ${profileError.message}` };
  }

  revalidatePath("/", "layout");
  const destination = canAccessAdminConsole(loaded.role.permissions) ? "/admin" : "/dashboard";
  redirect(destination);
}

/**
 * Creates a brand-new confirmed account from a valid admin invitation and assigns its role.
 */
export async function acceptInvitationAndRegister(
  _prev: AcceptInvitationState,
  formData: FormData,
): Promise<AcceptInvitationState> {
  const rawToken = String(formData.get("token") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (fullName.length < 2 || fullName.length > 120) {
    return { error: "Ingresa tu nombre completo (mínimo 2 caracteres)." };
  }
  if (password.length < 10 || password.length > 128) {
    return { error: "La contraseña debe tener entre 10 y 128 caracteres." };
  }
  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
  }

  const loaded = await loadActiveInvitationByRawToken(rawToken);
  if ("error" in loaded) return { error: loaded.error };

  const adminClient = createAdminClient();
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email: loaded.invitation.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createError || !created.user) {
    if (createError?.message?.toLowerCase().includes("already") || createError?.code === "email_exists") {
      return {
        error: "Ya existe una cuenta con este correo. Inicia sesión arriba para aceptar la invitación.",
      };
    }
    return { error: "No pudimos crear tu cuenta en este momento. Intenta de nuevo." };
  }

  const now = new Date().toISOString();
  const { data: claimed } = await adminClient
    .from("user_invitations")
    .update({ accepted_at: now, accepted_by: created.user.id })
    .eq("id", loaded.invitation.id)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (!claimed) {
    return { error: "Esta invitación ya fue utilizada." };
  }

  await adminClient
    .from("profiles")
    .update({
      full_name: fullName,
      rbac_role_id: loaded.role.id,
    })
    .eq("id", created.user.id);

  // Sign the new user into the browser session via hardened SSR cookies.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: loaded.invitation.email,
    password,
  });

  if (signInError) {
    redirect(`/login?next=${encodeURIComponent(canAccessAdminConsole(loaded.role.permissions) ? "/admin" : "/dashboard")}`);
  }

  revalidatePath("/", "layout");
  const destination = canAccessAdminConsole(loaded.role.permissions) ? "/admin" : "/dashboard";
  redirect(destination);
}
