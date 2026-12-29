import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import {
  canAccessAdminConsole,
  hasPermission,
  isPermissionKey,
  PERMISSION_KEYS,
  type PermissionKey,
  type RoleCategory,
} from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/supabase";

export type AssignedRbacRole = {
  id: string;
  slug: string;
  name: string;
  category: RoleCategory;
  is_system: boolean;
};

export type AuthenticatedProfile = Pick<
  ProfileRow,
  "id" | "email" | "full_name" | "role"
> & {
  rbac_role_id: string | null;
  rbacRole: AssignedRbacRole | null;
  permissions: PermissionKey[];
};

/**
 * Centralized, request-scoped session/profile + RBAC permission lookup.
 *
 * UI guards are intentionally not trusted as authorization. Every data access
 * function and Server Action that mutates managed content calls requireAdmin()
 * with the specific permission key required for that module.
 */
export const getAuthenticatedProfile = cache(
  async (): Promise<AuthenticatedProfile | null> => {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) return null;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,email,full_name,role,rbac_role_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      // Graceful fallback if an environment has not applied the RBAC migration yet.
      const fallback = await supabase
        .from("profiles")
        .select("id,email,full_name,role")
        .eq("id", user.id)
        .maybeSingle();

      if (fallback.error || !fallback.data) {
        console.error("Unable to load the authenticated profile:", profileError.message);
        return null;
      }

      const fallbackPermissions: PermissionKey[] =
        fallback.data.role === "admin" ? [...PERMISSION_KEYS] : ["portal.access"];
      return {
        ...fallback.data,
        rbac_role_id: null,
        rbacRole: null,
        permissions: fallbackPermissions,
      };
    }

    if (!profile) return null;

    let rbacRole: AssignedRbacRole | null = null;
    let permissions: PermissionKey[] = [];

    if (profile.rbac_role_id) {
      const { data: roleRow } = await supabase
        .from("rbac_roles")
        .select("id,slug,name,category,permissions,is_system")
        .eq("id", profile.rbac_role_id)
        .maybeSingle();

      if (roleRow) {
        rbacRole = {
          id: roleRow.id,
          slug: roleRow.slug,
          name: roleRow.name,
          category: roleRow.category,
          is_system: roleRow.is_system,
        };
        permissions = roleRow.permissions.filter(isPermissionKey);
      }
    }

    if (permissions.length === 0) {
      permissions = profile.role === "admin" ? [...PERMISSION_KEYS] : ["portal.access"];
    }

    return {
      id: profile.id,
      email: profile.email,
      full_name: profile.full_name,
      role: profile.role,
      rbac_role_id: profile.rbac_role_id ?? null,
      rbacRole,
      permissions,
    };
  },
);

export function profileHasPermission(
  profile: AuthenticatedProfile | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!profile) return false;
  return hasPermission(profile.permissions, permission, profile.role);
}

export async function requireUser(): Promise<AuthenticatedProfile> {
  const profile = await getAuthenticatedProfile();
  if (!profile) redirect("/login");
  return profile;
}

export async function requireAdmin(permission?: PermissionKey): Promise<AuthenticatedProfile> {
  const profile = await requireUser();
  if (!canAccessAdminConsole(profile.permissions, profile.role)) {
    redirect("/dashboard?error=admin-required");
  }
  if (permission && !hasPermission(profile.permissions, permission, profile.role)) {
    redirect("/admin?error=permission-denied");
  }
  return profile;
}

export async function getPostLoginDestination() {
  const profile = await getAuthenticatedProfile();
  if (!profile) return "/dashboard";
  return canAccessAdminConsole(profile.permissions, profile.role) ? "/admin" : "/dashboard";
}
