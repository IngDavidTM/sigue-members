import "server-only";

import { requireAdmin } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import type { RbacRoleCategory, RbacRoleRow, UserInvitationRow } from "@/types/supabase";

export type AdminUserListItem = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "user" | "admin";
  rbac_role_id: string | null;
  rbacRoleName: string;
  rbacRoleSlug: string;
  rbacRoleCategory: RbacRoleCategory;
  created_at: string;
};

export type AdminInvitationListItem = Pick<
  UserInvitationRow,
  | "id"
  | "email"
  | "full_name"
  | "rbac_role_id"
  | "custom_message"
  | "delivery_status"
  | "delivery_error"
  | "expires_at"
  | "accepted_at"
  | "revoked_at"
  | "created_at"
> & {
  roleName: string;
  roleCategory: RbacRoleCategory;
  inviterName: string;
};

export type AdminRoleWithCount = RbacRoleRow & {
  userCount: number;
};

export async function getAdminUsersAndInvitations() {
  const actor = await requireAdmin("users.manage");
  const supabase = await createClient();

  const [rolesRes, profilesRes, invitationsRes] = await Promise.all([
    supabase
      .from("rbac_roles")
      .select("*")
      .order("is_system", { ascending: false })
      .order("category")
      .order("name"),
    supabase
      .from("profiles")
      .select("id,email,full_name,role,rbac_role_id,created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("user_invitations")
      .select(
        "id,email,full_name,rbac_role_id,custom_message,invited_by,delivery_status,delivery_error,expires_at,accepted_at,revoked_at,created_at",
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const roles = rolesRes.data ?? [];
  const roleById = new Map(roles.map((r) => [r.id, r]));
  const profiles = profilesRes.data ?? [];
  const profileNameById = new Map(
    profiles.map((p) => [p.id, p.full_name?.trim() || p.email || "Administrador"]),
  );

  const users: AdminUserListItem[] = profiles.map((p) => {
    const assigned = p.rbac_role_id ? roleById.get(p.rbac_role_id) : undefined;
    const fallbackCategory: RbacRoleCategory = p.role === "admin" ? "admin" : "member";
    return {
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      role: p.role,
      rbac_role_id: p.rbac_role_id ?? null,
      rbacRoleName: assigned?.name ?? (p.role === "admin" ? "Administrador" : "Miembro"),
      rbacRoleSlug: assigned?.slug ?? (p.role === "admin" ? "admin" : "member"),
      rbacRoleCategory: assigned?.category ?? fallbackCategory,
      created_at: p.created_at,
    };
  });

  const invitations: AdminInvitationListItem[] = (invitationsRes.data ?? []).map((inv) => {
    const role = roleById.get(inv.rbac_role_id);
    return {
      id: inv.id,
      email: inv.email,
      full_name: inv.full_name,
      rbac_role_id: inv.rbac_role_id,
      custom_message: inv.custom_message,
      delivery_status: inv.delivery_status,
      delivery_error: inv.delivery_error,
      expires_at: inv.expires_at,
      accepted_at: inv.accepted_at,
      revoked_at: inv.revoked_at,
      created_at: inv.created_at,
      roleName: role?.name ?? "Rol eliminado",
      roleCategory: role?.category ?? "member",
      inviterName: inv.invited_by ? (profileNameById.get(inv.invited_by) ?? "Administrador") : "SIGUE Network",
    };
  });

  const now = Date.now();
  const pendingInvitations = invitations.filter(
    (inv) => !inv.accepted_at && !inv.revoked_at && new Date(inv.expires_at).getTime() > now,
  );

  const counts = {
    total: users.length,
    admins: users.filter((u) => u.rbacRoleCategory === "admin").length,
    staff: users.filter((u) => u.rbacRoleCategory === "staff").length,
    members: users.filter((u) => u.rbacRoleCategory === "member").length,
    pendingInvites: pendingInvitations.length,
  };

  return {
    actor,
    roles,
    users,
    invitations,
    pendingInvitations,
    counts,
    loadError: rolesRes.error?.message || profilesRes.error?.message || invitationsRes.error?.message || null,
  };
}

export async function getAdminRolesWithCounts() {
  const actor = await requireAdmin("roles.manage");
  const supabase = await createClient();

  const [rolesRes, profilesRes] = await Promise.all([
    supabase
      .from("rbac_roles")
      .select("*")
      .order("is_system", { ascending: false })
      .order("category")
      .order("name"),
    supabase.from("profiles").select("rbac_role_id"),
  ]);

  const countByRole = new Map<string, number>();
  for (const row of profilesRes.data ?? []) {
    if (row.rbac_role_id) {
      countByRole.set(row.rbac_role_id, (countByRole.get(row.rbac_role_id) ?? 0) + 1);
    }
  }

  const roles: AdminRoleWithCount[] = (rolesRes.data ?? []).map((role) => ({
    ...role,
    userCount: countByRole.get(role.id) ?? 0,
  }));

  return {
    actor,
    roles,
    loadError: rolesRes.error?.message || profilesRes.error?.message || null,
  };
}
