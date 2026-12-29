/**
 * Canonical SIGUE Network RBAC permissions, categories, and pure validation helpers.
 * Shared across server authorization, admin UI, and unit tests.
 */

export const PERMISSION_KEYS = [
  "admin.access",
  "analytics.view",
  "members.manage",
  "leads.manage",
  "forms.manage",
  "content.manage",
  "events.manage",
  "comments.moderate",
  "users.manage",
  "roles.manage",
  "portal.access",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const ROLE_CATEGORIES = ["admin", "staff", "member"] as const;
export type RoleCategory = (typeof ROLE_CATEGORIES)[number];

export type PermissionDefinition = {
  key: PermissionKey;
  label: string;
  description: string;
  group: "console" | "community" | "content" | "security";
};

export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = [
  {
    key: "admin.access",
    label: "Acceso a consola admin",
    description: "Permite entrar al panel de administración de SIGUE Network.",
    group: "console",
  },
  {
    key: "analytics.view",
    label: "Ver analítica y métricas",
    description: "Consultar visitas, tendencias, embudos y métricas de conversión.",
    group: "console",
  },
  {
    key: "portal.access",
    label: "Acceso al portal de miembros",
    description: "Entrar al espacio de miembros (/dashboard), recursos y directorio.",
    group: "console",
  },
  {
    key: "members.manage",
    label: "Gestionar organizaciones miembro",
    description: "Revisar, aprobar y administrar organizaciones y análisis de red.",
    group: "community",
  },
  {
    key: "leads.manage",
    label: "Gestionar respuestas y leads",
    description: "Ver, filtrar, cambiar estado y exportar respuestas de formularios.",
    group: "community",
  },
  {
    key: "forms.manage",
    label: "Crear y editar formularios",
    description: "Configurar preguntas, traducciones y publicación de formularios dinámicos.",
    group: "community",
  },
  {
    key: "content.manage",
    label: "Gestionar blogs, series y etiquetas",
    description: "Crear, editar y publicar artículos, series y etiquetas editoriales.",
    group: "content",
  },
  {
    key: "events.manage",
    label: "Gestionar eventos, grabaciones y sedes",
    description: "Administrar agenda de eventos, grabaciones para miembros y sedes.",
    group: "content",
  },
  {
    key: "comments.moderate",
    label: "Moderar comentarios",
    description: "Aprobar, rechazar o marcar como spam los comentarios del blog.",
    group: "content",
  },
  {
    key: "users.manage",
    label: "Gestionar usuarios e invitaciones",
    description: "Invitar administradores, staff o miembros y asignarles roles.",
    group: "security",
  },
  {
    key: "roles.manage",
    label: "Crear y editar roles y permisos",
    description: "Definir nuevos roles personalizados y controlar su matriz de permisos.",
    group: "security",
  },
] as const;

export const PERMISSION_GROUPS: readonly { key: PermissionDefinition["group"]; label: string }[] = [
  { key: "console", label: "Consola y acceso general" },
  { key: "community", label: "Comunidad, miembros y leads" },
  { key: "content", label: "Contenido editorial y eventos" },
  { key: "security", label: "Administración y seguridad" },
];

export const ROLE_CATEGORY_META: Record<
  RoleCategory,
  { label: string; pluralLabel: string; invitationNoun: string; description: string }
> = {
  admin: {
    label: "Administrador",
    pluralLabel: "Administradores",
    invitationNoun: "administrador",
    description: "Acceso administrativo de alto nivel a la consola de SIGUE Network.",
  },
  staff: {
    label: "Staff",
    pluralLabel: "Staff",
    invitationNoun: "parte del equipo (staff)",
    description: "Acceso a módulos específicos de la consola según los permisos asignados.",
  },
  member: {
    label: "Miembro",
    pluralLabel: "Miembros",
    invitationNoun: "miembro",
    description: "Acceso al portal de miembros SIGUE sin acceso a la consola de administración.",
  },
};

const VALID_PERMISSIONS = new Set<string>(PERMISSION_KEYS);

export function isPermissionKey(value: string): value is PermissionKey {
  return VALID_PERMISSIONS.has(value);
}

export function isRoleCategory(value: string): value is RoleCategory {
  return value === "admin" || value === "staff" || value === "member";
}

/**
 * Normalizes a list of permission strings for a given role category:
 * - Drops unknown keys and duplicates
 * - Ensures `member` roles never grant console/admin permissions
 * - Ensures `admin` / `staff` roles with any console module permission include `admin.access`
 * - Always keeps `portal.access` enabled so every authenticated account can visit /dashboard
 */
export function normalizeRolePermissions(
  category: RoleCategory,
  rawPermissions: readonly string[],
): PermissionKey[] {
  const unique = new Set<PermissionKey>();

  for (const perm of rawPermissions) {
    if (isPermissionKey(perm)) unique.add(perm);
  }

  unique.add("portal.access");

  if (category === "member") {
    return ["portal.access"];
  }

  const hasAnyConsoleModule = Array.from(unique).some((perm) => perm !== "portal.access");
  if (category === "admin" || hasAnyConsoleModule) {
    unique.add("admin.access");
  }

  return PERMISSION_KEYS.filter((perm) => unique.has(perm));
}

export function slugifyRoleName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function validateRolePayload(input: {
  name: string;
  description?: string;
  category: string;
  permissions: readonly string[];
}):
  | { ok: true; data: { name: string; slug: string; description: string; category: RoleCategory; permissions: PermissionKey[] } }
  | { ok: false; error: string } {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "El nombre del rol debe tener entre 2 y 80 caracteres." };
  }

  const slug = slugifyRoleName(name);
  if (slug.length < 2) {
    return { ok: false, error: "El nombre del rol debe incluir al menos 2 letras o números." };
  }

  if (!isRoleCategory(input.category)) {
    return { ok: false, error: "Selecciona una categoría válida (Administrador, Staff o Miembro)." };
  }

  const description = (input.description ?? "").trim().slice(0, 300);
  const permissions = normalizeRolePermissions(input.category, input.permissions);

  if (input.category === "staff" && permissions.filter((p) => p !== "portal.access").length === 0) {
    return { ok: false, error: "Un rol de Staff debe tener al menos un permiso de consola." };
  }

  return {
    ok: true,
    data: { name, slug, description, category: input.category, permissions },
  };
}

export function canAccessAdminConsole(permissions: readonly string[], legacyRole?: string | null): boolean {
  if (permissions.includes("admin.access")) return true;
  return permissions.length === 0 && legacyRole === "admin";
}

export function hasPermission(
  permissions: readonly string[],
  required: PermissionKey,
  legacyRole?: string | null,
): boolean {
  if (permissions.includes(required)) return true;
  return permissions.length === 0 && legacyRole === "admin";
}
