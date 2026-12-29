import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";

import { getAdminRolesWithCounts } from "@/lib/auth/admin-rbac-queries";
import { profileHasPermission } from "@/lib/auth/authorization";

import contentStyles from "../content.module.css";
import rbacStyles from "../rbac.module.css";
import { RoleManagerClient } from "./RoleManagerClient";

export const metadata: Metadata = {
  title: "Roles y permisos",
};

export default async function AdminRolesPage() {
  const { actor, roles, loadError } = await getAdminRolesWithCounts();
  const canManageUsers = profileHasPermission(actor, "users.manage");

  return (
    <div className={contentStyles.page}>
      <header className={contentStyles.pageHeader}>
        <div>
          <span className={contentStyles.eyebrow}>Administración y accesos</span>
          <h1>Roles y permisos</h1>
          <p>
            Crea roles personalizados para administradores, staff o miembros y controla exactamente qué módulos puede usar cada rol.
          </p>
        </div>
        {canManageUsers ? (
          <Link href="/admin/usuarios" className={contentStyles.secondaryLink}>
            <Users size={16} aria-hidden="true" /> Ir a usuarios e invitaciones
          </Link>
        ) : null}
      </header>

      {loadError ? (
        <div className={rbacStyles.feedbackError} role="alert" style={{ marginBottom: 20 }}>
          No se pudieron cargar los roles ({loadError}). Asegúrate de aplicar la migración RBAC en Supabase.
        </div>
      ) : null}

      <RoleManagerClient roles={roles} />
    </div>
  );
}
