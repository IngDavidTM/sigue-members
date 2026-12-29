"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Copy, Mail, Send } from "lucide-react";

import { inviteUserAction, type RbacActionState } from "@/app/(system)/admin/actions/rbac";
import {
  PERMISSION_DEFINITIONS,
  ROLE_CATEGORY_META,
  type RoleCategory,
} from "@/lib/auth/permissions";
import type { RbacRoleRow } from "@/types/supabase";

import styles from "../rbac.module.css";

const initialState: RbacActionState = {};

const permLabelByKey = new Map(PERMISSION_DEFINITIONS.map((p) => [p.key, p.label]));

export function InviteUserForm({ roles }: { roles: RbacRoleRow[] }) {
  const [state, action, pending] = useActionState(inviteUserAction, initialState);
  const defaultRoleId = roles.find((r) => r.slug === "admin")?.id ?? roles[0]?.id ?? "";
  const [selectedRoleId, setSelectedRoleId] = useState(defaultRoleId);
  const [copied, setCopied] = useState(false);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId],
  );

  const groupedRoles = useMemo(() => {
    const groups: Record<RoleCategory, RbacRoleRow[]> = { admin: [], staff: [], member: [] };
    for (const role of roles) {
      groups[role.category].push(role);
    }
    return groups;
  }, [roles]);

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
    <section className={styles.panel} aria-labelledby="invite-user-heading">
      <div className={styles.panelHeader}>
        <div>
          <h2 id="invite-user-heading">Invitar persona a SIGUE Network</h2>
          <p>
            Crea invitaciones para administradores, staff o miembros. Se envía un correo con el rol asignado y un enlace seguro de un solo uso.
          </p>
        </div>
      </div>

      <form action={action} style={{ display: "grid", gap: "16px" }}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label htmlFor="invite-email">Correo electrónico *</label>
            <input
              id="invite-email"
              name="email"
              type="email"
              required
              placeholder="persona@organizacion.org"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="invite-name">Nombre completo (opcional)</label>
            <input
              id="invite-name"
              name="fullName"
              type="text"
              maxLength={120}
              placeholder="Ej. María Gómez"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="invite-role">Rol asignado *</label>
            <select
              id="invite-role"
              name="roleId"
              required
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className={styles.select}
            >
              {(["admin", "staff", "member"] as const).map((cat) =>
                groupedRoles[cat].length > 0 ? (
                  <optgroup key={cat} label={ROLE_CATEGORY_META[cat].pluralLabel}>
                    {groupedRoles[cat].map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label htmlFor="invite-message">Mensaje personalizado (opcional)</label>
            <textarea
              id="invite-message"
              name="customMessage"
              maxLength={500}
              placeholder="Ej. ¡Bienvenido al equipo de SIGUE Network! Aquí tienes tu acceso para colaborar en el área editorial."
              className={styles.textarea}
            />
          </div>
        </div>

        {selectedRole ? (
          <div className={styles.rolePreview}>
            <p>
              <Mail size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }} />
              <strong>Vista previa del mensaje:</strong> “Te invitaron a unirte a SIGUE Network como{" "}
              <strong>{ROLE_CATEGORY_META[selectedRole.category].invitationNoun}</strong> con el rol{" "}
              <strong>{selectedRole.name}</strong>.”
            </p>
            {selectedRole.description ? <p>{selectedRole.description}</p> : null}
            <div className={styles.permChips}>
              {selectedRole.permissions.map((perm) => (
                <span key={perm} className={styles.permChip}>
                  {permLabelByKey.get(perm as never) ?? perm}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {state.error ? (
          <div className={styles.feedbackError} role="alert">
            {state.error}
          </div>
        ) : null}

        {state.ok && state.message ? (
          <div className={styles.feedbackSuccess} role="status">
            <span>{state.message}</span>
            {state.acceptUrl ? (
              <div className={styles.copyBox}>
                <code>{state.acceptUrl}</code>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => handleCopy(state.acceptUrl!)}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? "Copiado" : "Copiar enlace"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <div>
          <button type="submit" disabled={pending || roles.length === 0} className={styles.primaryBtn}>
            <Send size={16} aria-hidden="true" />
            {pending ? "Enviando invitación..." : "Crear y enviar invitación"}
          </button>
        </div>
      </form>
    </section>
  );
}
