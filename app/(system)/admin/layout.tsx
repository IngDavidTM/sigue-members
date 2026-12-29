import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LayoutDashboard, LogOut } from "lucide-react";

import { profileHasPermission, requireAdmin } from "@/lib/auth/authorization";
import type { PermissionKey } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/services/auth/logout";

import { AdminNav, type AdminNavItem } from "./AdminNav";
import styles from "./admin.module.css";

export const metadata: Metadata = {
  title: { default: "Administración | SIGUE Network", template: "%s | SIGUE Admin" },
  robots: { index: false, follow: false },
};

async function getPendingBadges() {
  const supabase = await createClient();
  const [newLeads, pendingComments, submittedOrgs] = await Promise.all([
    supabase.from("dynamic_form_submissions").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("blog_comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("organizations").select("id", { count: "exact", head: true }).eq("status", "submitted"),
  ]);
  return {
    newLeads: newLeads.count ?? 0,
    pendingComments: pendingComments.count ?? 0,
    submittedOrgs: submittedOrgs.count ?? 0,
  };
}

type GatedNavItem = AdminNavItem & { permission?: PermissionKey; group: string };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [profile, badges] = await Promise.all([requireAdmin(), getPendingBadges()]);
  const displayName = profile.full_name?.trim() || profile.email || "Administrador";
  const roleLabel = profile.rbacRole?.name ?? "Administrador";

  const candidateItems: GatedNavItem[] = [
    { href: "/admin", label: "Resumen", icon: "overview", exact: true, group: "Panel" },
    { href: "/admin/analitica", label: "Analítica y Leads", icon: "analytics", permission: "analytics.view", group: "Panel" },
    {
      href: "/admin/miembros",
      label: "Miembros",
      icon: "members",
      excludePrefix: "/admin/miembros/analisis",
      badge: badges.submittedOrgs,
      permission: "members.manage",
      group: "Comunidad y Leads",
    },
    { href: "/admin/miembros/analisis", label: "Análisis de red", icon: "network", permission: "members.manage", group: "Comunidad y Leads" },
    { href: "/admin/respuestas", label: "Respuestas y Leads", icon: "leads", badge: badges.newLeads, permission: "leads.manage", group: "Comunidad y Leads" },
    { href: "/admin/formularios", label: "Formularios", icon: "forms", permission: "forms.manage", group: "Comunidad y Leads" },
    { href: "/admin/blogs", label: "Blogs", icon: "blogs", permission: "content.manage", group: "Contenido" },
    { href: "/admin/eventos", label: "Eventos", icon: "events", permission: "events.manage", group: "Contenido" },
    { href: "/admin/series", label: "Series", icon: "series", permission: "content.manage", group: "Contenido" },
    { href: "/admin/tags", label: "Etiquetas", icon: "tags", permission: "content.manage", group: "Contenido" },
    { href: "/admin/sedes", label: "Sedes", icon: "venues", permission: "events.manage", group: "Contenido" },
    { href: "/admin/comentarios", label: "Comentarios", icon: "comments", badge: badges.pendingComments, permission: "comments.moderate", group: "Contenido" },
    { href: "/admin/usuarios", label: "Usuarios y accesos", icon: "users", permission: "users.manage", group: "Accesos y Seguridad" },
    { href: "/admin/roles", label: "Roles y permisos", icon: "roles", permission: "roles.manage", group: "Accesos y Seguridad" },
  ];

  const items: AdminNavItem[] = [];
  let lastGroup: string | null = null;
  for (const entry of candidateItems) {
    if (entry.permission && !profileHasPermission(profile, entry.permission)) continue;
    const isNewGroup = entry.group !== lastGroup;
    items.push({
      href: entry.href,
      label: entry.label,
      icon: entry.icon,
      exact: entry.exact,
      excludePrefix: entry.excludePrefix,
      badge: entry.badge,
      groupLabel: isNewGroup ? entry.group : undefined,
      dividerBefore: isNewGroup && lastGroup !== null,
    });
    lastGroup = entry.group;
  }

  return (
    <div className={styles.shell}>
      <a href="#admin-content" className={styles.skipLink}>
        Saltar al contenido principal
      </a>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/admin" aria-label="Administración SIGUE">
          <span className={styles.brandLogoTile}>
            <Image src="/images/home-2026/logo-transparent.png" alt="" width={28} height={34} priority />
          </span>
          <div>
            <strong>SIGUE</strong>
            <span>Administración</span>
          </div>
        </Link>

        <AdminNav items={items} />

        <div className={styles.sidebarFooter}>
          <Link href="/dashboard" className={`${styles.footerButton} ${styles.footerButtonMuted}`}>
            <LayoutDashboard size={16} aria-hidden="true" />
            <span>Portal miembros</span>
          </Link>
          <Link href="/es" className={`${styles.footerButton} ${styles.footerButtonMuted}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Sitio público</span>
          </Link>
          <form action={logout}>
            <button className={styles.footerButton} type="submit">
              <LogOut size={16} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </form>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <span className={styles.topbarContext}>
            <span className={styles.topbarDot} aria-hidden="true" />
            Consola SIGUE Network
          </span>
          <div className={styles.topbarUser}>
            <span className={styles.avatar} aria-hidden="true">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span className={styles.userMeta}>
              <strong className={styles.userName}>{displayName}</strong>
              <small className={styles.userEmail}>
                {roleLabel}{profile.email ? ` · ${profile.email}` : ""}
              </small>
            </span>
          </div>
        </header>
        <main id="admin-content" tabIndex={-1} className={styles.contentWrap}>
          {children}
        </main>
      </div>
    </div>
  );
}
