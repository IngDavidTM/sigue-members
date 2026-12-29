"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Check, Copy, RefreshCw, Trash2 } from "lucide-react";

import {
  assignUserRoleAction,
  resendInvitationAction,
  revokeInvitationAction,
  type RbacActionState,
} from "@/app/(system)/admin/actions/rbac";
import type {
  AdminInvitationListItem,
  AdminUserListItem,
} from "@/lib/auth/admin-rbac-queries";
import { ROLE_CATEGORY_META, type RoleCategory } from "@/lib/auth/permissions";
import type { RbacRoleRow } from "@/types/supabase";

import styles from "../rbac.module.css";

function categoryBadgeClass(category: RoleCategory) {
  if (category === "admin") return `${styles.badge} ${styles.badgeAdmin}`;
  if (category === "staff") return `${styles.badge} ${styles.badgeStaff}`;
  return `${styles.badge} ${styles.badgeMember}`;
}

function deliveryBadge(status: AdminInvitationListItem["delivery_status"]) {
  if (status === "sent") return { label: "Correo enviado", cls: `${styles.badge} ${styles.badgeSent}` };
  if (status === "manual") return { label: "Enlace manual", cls: `${styles.badge} ${styles.badgeManual}` };
  if (status === "failed") return { label: "Error de correo", cls: `${styles.badge} ${styles.badgeFailed}` };
  return { label: "Pendiente", cls: `${styles.badge} ${styles.badgeManual}` };
}

function UserRoleRow({
  user,
  roles,
  isSelf,
}: {
  user: AdminUserListItem;
  roles: RbacRoleRow[];
  isSelf: boolean;
}) {
  const [state, action, pending] = useActionState(assignUserRoleAction, {} as RbacActionState);
  const [selectedRoleId, setSelectedRoleId] = useState(
    user.rbac_role_id ?? roles.find((r) => r.slug === user.rbacRoleSlug)?.id ?? "",
  );

  const groupedRoles = useMemo(() => {
    const groups: Record<RoleCategory, RbacRoleRow[]> = { admin: [], staff: [], member: [] };
    for (const r of roles) groups[r.category].push(r);
    return groups;
  }, [roles]);

  return (
    <tr>
      <td>
        <div className={styles.userCell}>
          <strong>
            {user.full_name?.trim() || "Sin nombre"} {isSelf ? "(Tú)" : ""}
          </strong>
          <small>{user.email || "—"}</small>
        </div>
      </td>
      <td>
        <span className={categoryBadgeClass(user.rbacRoleCategory)}>
          {ROLE_CATEGORY_META[user.rbacRoleCategory].label}
        </span>
      </td>
      <td>
        <form action={action} className={styles.inlineRoleForm}>
          <input type="hidden" name="userId" value={user.id} />
          <select
            name="roleId"
            aria-label={`Rol para ${user.email ?? user.id}`}
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className={styles.inlineSelect}
          >
            {(["admin", "staff", "member"] as const).map((cat) =>
              groupedRoles[cat].length > 0 ? (
                <optgroup key={cat} label={ROLE_CATEGORY_META[cat].pluralLabel}>
                  {groupedRoles[cat].map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </optgroup>
              ) : null,
            )}
          </select>
          <button
            type="submit"
            disabled={pending || selectedRoleId === user.rbac_role_id}
            className={styles.secondaryBtn}
          >
            {pending ? "Guardando..." : "Guardar"}
          </button>
        </form>
        {state.error ? (
          <small style={{ display: "block", marginTop: 4, color: "#a90035", fontWeight: 700 }}>
            {state.error}
          </small>
        ) : null}
        {state.ok && state.message ? (
          <small style={{ display: "block", marginTop: 4, color: "#14643d", fontWeight: 700 }}>
            {state.message}
          </small>
        ) : null}
      </td>
      <td>{new Date(user.created_at).toLocaleDateString("es-EC")}</td>
    </tr>
  );
}

export function UsersAndInvitationsClient({
  actorId,
  users,
  roles,
  pendingInvitations,
}: {
  actorId: string;
  users: AdminUserListItem[];
  roles: RbacRoleRow[];
  pendingInvitations: AdminInvitationListItem[];
}) {
  const [categoryFilter, setCategoryFilter] = useState<"all" | RoleCategory>("all");
  const [query, setQuery] = useState("");
  const [inviteNotice, setInviteNotice] = useState<RbacActionState | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (categoryFilter !== "all" && u.rbacRoleCategory !== categoryFilter) return false;
      if (!q) return true;
      return (
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        u.rbacRoleName.toLowerCase().includes(q)
      );
    });
  }, [users, categoryFilter, query]);

  function handleResend(invitationId: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("invitationId", invitationId);
      const res = await resendInvitationAction(fd);
      setInviteNotice(res);
    });
  }

  function handleRevoke(invitationId: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("invitationId", invitationId);
      const res = await revokeInvitationAction(fd);
      setInviteNotice(res);
    });
  }

  async function handleCopy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <section className={styles.panel} aria-labelledby="users-directory-heading">
        <div className={styles.panelHeader}>
          <div>
            <h2 id="users-directory-heading">Usuarios registrados ({filteredUsers.length})</h2>
            <p>
              Cambia el rol de cualquier persona entre Administrador, Staff o Miembro. El registro público solo crea miembros.
            </p>
          </div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.filterTabs} role="tablist" aria-label="Filtrar por categoría">
            {(
              [
                ["all", "Todos"],
                ["admin", "Administradores"],
                ["staff", "Staff"],
                ["member", "Miembros"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={categoryFilter === key}
                onClick={() => setCategoryFilter(key)}
                className={`${styles.filterTab} ${categoryFilter === key ? styles.filterTabActive : ""}`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, correo o rol..."
            aria-label="Buscar usuarios"
            className={styles.searchInput}
          />
        </div>

        {filteredUsers.length === 0 ? (
          <div className={styles.emptyState}>No hay usuarios que coincidan con el filtro actual.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Persona</th>
                  <th>Categoría</th>
                  <th>Rol asignado</th>
                  <th>Registro</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <UserRoleRow
                    key={user.id}
                    user={user}
                    roles={roles}
                    isSelf={user.id === actorId}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="pending-invitations-heading">
        <div className={styles.panelHeader}>
          <div>
            <h2 id="pending-invitations-heading">
              Invitaciones pendientes ({pendingInvitations.length})
            </h2>
            <p>
              Reenvía un nuevo enlace seguro (válido 14 días) o revoca invitaciones que ya no deban usarse.
            </p>
          </div>
        </div>

        {inviteNotice?.error ? (
          <div className={styles.feedbackError} role="alert">
            {inviteNotice.error}
          </div>
        ) : null}

        {inviteNotice?.ok && inviteNotice.message ? (
          <div className={styles.feedbackSuccess} role="status">
            <span>{inviteNotice.message}</span>
            {inviteNotice.acceptUrl ? (
              <div className={styles.copyBox}>
                <code>{inviteNotice.acceptUrl}</code>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => handleCopy(inviteNotice.acceptUrl!)}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? "Copiado" : "Copiar enlace"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {pendingInvitations.length === 0 ? (
          <div className={styles.emptyState}>No hay invitaciones pendientes en este momento.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Invitado</th>
                  <th>Rol</th>
                  <th>Envío</th>
                  <th>Caduca</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pendingInvitations.map((inv) => {
                  const status = deliveryBadge(inv.delivery_status);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <div className={styles.userCell}>
                          <strong>{inv.full_name?.trim() || inv.email}</strong>
                          <small>{inv.email}</small>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span className={categoryBadgeClass(inv.roleCategory)}>
                            {ROLE_CATEGORY_META[inv.roleCategory].label}
                          </span>
                          <span>{inv.roleName}</span>
                        </div>
                      </td>
                      <td>
                        <span className={status.cls}>{status.label}</span>
                      </td>
                      <td>{new Date(inv.expires_at).toLocaleDateString("es-EC")}</td>
                      <td>
                        <div className={styles.actionsRow}>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleResend(inv.id)}
                            className={styles.secondaryBtn}
                          >
                            <RefreshCw size={14} /> Reenviar
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRevoke(inv.id)}
                            className={styles.dangerBtn}
                          >
                            <Trash2 size={14} /> Revocar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
