"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus, Save, Shield, Trash2 } from "lucide-react";

import {
  createRbacRoleAction,
  deleteRbacRoleAction,
  updateRbacRoleAction,
  type RbacActionState,
} from "@/app/(system)/admin/actions/rbac";
import type { AdminRoleWithCount } from "@/lib/auth/admin-rbac-queries";
import {
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  ROLE_CATEGORY_META,
  type PermissionKey,
  type RoleCategory,
} from "@/lib/auth/permissions";

import styles from "../rbac.module.css";

const permLabelByKey = new Map(PERMISSION_DEFINITIONS.map((p) => [p.key, p.label]));

function categoryBadgeClass(category: RoleCategory) {
  if (category === "admin") return `${styles.badge} ${styles.badgeAdmin}`;
  if (category === "staff") return `${styles.badge} ${styles.badgeStaff}`;
  return `${styles.badge} ${styles.badgeMember}`;
}

function PermissionMatrix({
  category,
  selected,
  onToggle,
  lockedSuperAdmin = false,
}: {
  category: RoleCategory;
  selected: Set<PermissionKey>;
  onToggle: (key: PermissionKey) => void;
  lockedSuperAdmin?: boolean;
}) {
  return (
    <div className={styles.permGroups}>
      {PERMISSION_GROUPS.map((group) => {
        const defs = PERMISSION_DEFINITIONS.filter((d) => d.group === group.key);
        return (
          <div key={group.key} className={styles.permGroupCard}>
            <h3>{group.label}</h3>
            {defs.map((def) => {
              const isMemberBlocked = category === "member" && def.key !== "portal.access";
              const isLockedOn =
                def.key === "portal.access" ||
                (lockedSuperAdmin &&
                  (def.key === "admin.access" ||
                    def.key === "users.manage" ||
                    def.key === "roles.manage"));
              const checked = isMemberBlocked ? false : isLockedOn ? true : selected.has(def.key);

              return (
                <label
                  key={def.key}
                  className={styles.permOption}
                  style={{ opacity: isMemberBlocked ? 0.45 : 1 }}
                >
                  <input
                    type="checkbox"
                    name="permissions"
                    value={def.key}
                    checked={checked}
                    disabled={isMemberBlocked || isLockedOn}
                    onChange={() => onToggle(def.key)}
                  />
                  {/* Ensure locked-on checkboxes still submit their value */}
                  {isLockedOn ? <input type="hidden" name="permissions" value={def.key} /> : null}
                  <span>
                    <strong>{def.label}</strong>
                    <small>{def.description}</small>
                  </span>
                </label>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function CreateRolePanel() {
  const [state, action, pending] = useActionState(createRbacRoleAction, {} as RbacActionState);
  const [category, setCategory] = useState<RoleCategory>("staff");
  const [selected, setSelected] = useState<Set<PermissionKey>>(
    () => new Set<PermissionKey>(["admin.access", "portal.access", "content.manage"]),
  );

  function togglePerm(key: PermissionKey) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <section className={styles.panel} aria-labelledby="create-role-heading">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="create-role-heading">Crear nuevo rol</h2>
          <p>
            Define roles a medida para tu equipo (por ejemplo: Coordinador de Eventos, Editor de Blog, Analista de Leads o Co-Administrador) y controla exactamente qué puede ver y editar cada uno.
          </p>
        </div>
      </div>

      <form action={action} style={{ display: "grid", gap: "16px" }}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label htmlFor="new-role-name">Nombre del rol *</label>
            <input
              id="new-role-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder="Ej. Coordinador de Eventos"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="new-role-category">Categoría *</label>
            <select
              id="new-role-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as RoleCategory)}
              className={styles.select}
            >
              <option value="admin">Administrador — Acceso de alto nivel</option>
              <option value="staff">Staff — Módulos específicos de consola</option>
              <option value="member">Miembro — Solo portal de miembros</option>
            </select>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="new-role-desc">Descripción</label>
            <input
              id="new-role-desc"
              name="description"
              type="text"
              maxLength={300}
              placeholder="Explica brevemente qué responsabilidades cubre este rol."
              className={styles.input}
            />
          </div>
        </div>

        <PermissionMatrix category={category} selected={selected} onToggle={togglePerm} />

        {state.error ? (
          <div className={styles.feedbackError} role="alert">
            {state.error}
          </div>
        ) : null}

        {state.ok && state.message ? (
          <div className={styles.feedbackSuccess} role="status">
            {state.message}
          </div>
        ) : null}

        <div>
          <button type="submit" disabled={pending} className={styles.primaryBtn}>
            <Plus size={16} aria-hidden="true" />
            {pending ? "Creando rol..." : "Crear rol"}
          </button>
        </div>
      </form>
    </section>
  );
}

function EditableRoleCard({ role }: { role: AdminRoleWithCount }) {
  const [editing, setEditing] = useState(false);
  const [state, updateAction, pending] = useActionState(updateRbacRoleAction, {} as RbacActionState);
  const [deleteState, setDeleteState] = useState<RbacActionState | null>(null);
  const [deleting, startDelete] = useTransition();

  const [category, setCategory] = useState<RoleCategory>(role.category);
  const [selected, setSelected] = useState<Set<PermissionKey>>(
    () => new Set(role.permissions as PermissionKey[]),
  );

  const isSuperAdmin = role.slug === "super-admin";
  const isBaseMember = role.slug === "member";

  function togglePerm(key: PermissionKey) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleDelete() {
    startDelete(async () => {
      const fd = new FormData();
      fd.set("roleId", role.id);
      const res = await deleteRbacRoleAction(fd);
      setDeleteState(res);
    });
  }

  return (
    <article className={styles.roleCard}>
      <div className={styles.roleCardTop}>
        <div>
          <div className={styles.roleCardTitle}>
            <Shield size={18} color="#5a188d" aria-hidden="true" />
            <h3>{role.name}</h3>
            <span className={categoryBadgeClass(role.category)}>
              {ROLE_CATEGORY_META[role.category].label}
            </span>
            {role.is_system ? (
              <span className={styles.permChip}>Rol base</span>
            ) : null}
            <span className={styles.permChip}>
              {role.userCount} {role.userCount === 1 ? "usuario" : "usuarios"}
            </span>
          </div>
          {role.description ? <p className={styles.roleMeta}>{role.description}</p> : null}
        </div>

        <div className={styles.actionsRow}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? "Cerrar editor" : "Editar permisos"}
          </button>
          {!role.is_system ? (
            <button
              type="button"
              className={styles.dangerBtn}
              disabled={deleting}
              onClick={handleDelete}
            >
              <Trash2 size={14} /> {deleting ? "Eliminando..." : "Eliminar"}
            </button>
          ) : null}
        </div>
      </div>

      {!editing ? (
        <div className={styles.permChips}>
          {role.permissions.map((perm) => (
            <span key={perm} className={styles.permChip}>
              {permLabelByKey.get(perm as PermissionKey) ?? perm}
            </span>
          ))}
        </div>
      ) : (
        <form action={updateAction} style={{ display: "grid", gap: "16px", paddingTop: "8px", borderTop: "1px solid #f1eaf9" }}>
          <input type="hidden" name="roleId" value={role.id} />

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor={`role-name-${role.id}`}>Nombre del rol</label>
              <input
                id={`role-name-${role.id}`}
                name="name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                defaultValue={role.name}
                className={styles.input}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor={`role-cat-${role.id}`}>Categoría</label>
              <select
                id={`role-cat-${role.id}`}
                name="category"
                value={category}
                disabled={isSuperAdmin || isBaseMember}
                onChange={(e) => setCategory(e.target.value as RoleCategory)}
                className={styles.select}
              >
                <option value="admin">Administrador</option>
                <option value="staff">Staff</option>
                <option value="member">Miembro</option>
              </select>
              {isSuperAdmin || isBaseMember ? (
                <input type="hidden" name="category" value={category} />
              ) : null}
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label htmlFor={`role-desc-${role.id}`}>Descripción</label>
              <input
                id={`role-desc-${role.id}`}
                name="description"
                type="text"
                maxLength={300}
                defaultValue={role.description}
                className={styles.input}
              />
            </div>
          </div>

          <PermissionMatrix
            category={category}
            selected={selected}
            onToggle={togglePerm}
            lockedSuperAdmin={isSuperAdmin}
          />

          {state.error ? (
            <div className={styles.feedbackError} role="alert">
              {state.error}
            </div>
          ) : null}

          {state.ok && state.message ? (
            <div className={styles.feedbackSuccess} role="status">
              {state.message}
            </div>
          ) : null}

          <div>
            <button type="submit" disabled={pending} className={styles.primaryBtn}>
              <Save size={16} aria-hidden="true" />
              {pending ? "Guardando cambios..." : "Guardar rol y permisos"}
            </button>
          </div>
        </form>
      )}

      {deleteState?.error ? (
        <div className={styles.feedbackError} role="alert">
          {deleteState.error}
        </div>
      ) : null}
    </article>
  );
}

export function RoleManagerClient({ roles }: { roles: AdminRoleWithCount[] }) {
  return (
    <div className={styles.splitGrid}>
      <CreateRolePanel />

      <section className={styles.panel} aria-labelledby="existing-roles-heading">
        <div className={styles.panelHeader}>
          <div>
            <h2 id="existing-roles-heading">Roles configurados ({roles.length})</h2>
            <p>
              Al actualizar los permisos de un rol, todos los usuarios asignados reciben los cambios inmediatamente.
            </p>
          </div>
        </div>

        <div className={styles.roleCardList}>
          {roles.map((role) => (
            <EditableRoleCard key={role.id} role={role} />
          ))}
        </div>
      </section>
    </div>
  );
}
