import type { Metadata } from "next";
import Link from "next/link";
import { Shield } from "lucide-react";

import { getAdminUsersAndInvitations } from "@/lib/auth/admin-rbac-queries";
import { profileHasPermission } from "@/lib/auth/authorization";

import contentStyles from "../content.module.css";
import rbacStyles from "../rbac.module.css";
import { InviteUserForm } from "./InviteUserForm";
import { UsersAndInvitationsClient } from "./UsersAndInvitationsClient";

export const metadata: Metadata = {
  title: "Usuarios y accesos",
};

export default async function AdminUsersPage() {
  const { actor, roles, users, pendingInvitations, counts, loadError } =
    await getAdminUsersAndInvitations();

  const canManageRoles = profileHasPermission(actor, "roles.manage");

  return (
    <div className={contentStyles.page}>
      <header className={contentStyles.pageHeader}>
        <div>
          <span className={contentStyles.eyebrow}>Administración y accesos</span>
          <h1>Usuarios y accesos</h1>
          <p>
            Invita nuevos administradores, personal de staff o miembros y controla sus roles. El registro público solo crea cuentas de miembro.
          </p>
        </div>
        {canManageRoles ? (
          <Link href="/admin/roles" className={contentStyles.secondaryLink}>
            <Shield size={16} aria-hidden="true" /> Gestionar roles y permisos
          </Link>
        ) : null}
      </header>

      {loadError ? (
        <div className={rbacStyles.feedbackError} role="alert" style={{ marginBottom: 20 }}>
          No se pudieron cargar todos los datos de accesos ({loadError}). Asegúrate de aplicar la migración RBAC en Supabase.
        </div>
      ) : null}

      <section className={rbacStyles.gridStats} aria-label="Resumen de usuarios">
        <div className={rbacStyles.statCard}>
          <span>Total usuarios</span>
          <strong>{counts.total}</strong>
        </div>
        <div className={`${rbacStyles.statCard} ${rbacStyles.statCardAccent}`}>
          <span>Administradores</span>
          <strong>{counts.admins}</strong>
        </div>
        <div className={rbacStyles.statCard}>
          <span>Staff</span>
          <strong>{counts.staff}</strong>
        </div>
        <div className={rbacStyles.statCard}>
          <span>Miembros</span>
          <strong>{counts.members}</strong>
        </div>
        <div className={rbacStyles.statCard}>
          <span>Invitaciones activas</span>
          <strong>{counts.pendingInvites}</strong>
        </div>
      </section>

      <div className={rbacStyles.splitGrid}>
        <InviteUserForm roles={roles} />
        <UsersAndInvitationsClient
          actorId={actor.id}
          users={users}
          roles={roles}
          pendingInvitations={pendingInvitations}
        />
      </div>
    </div>
  );
}
