import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LayoutDashboard, LogOut } from "lucide-react";

import { requireAdmin } from "@/lib/auth/authorization";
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

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [profile, badges] = await Promise.all([requireAdmin(), getPendingBadges()]);
  const displayName = profile.full_name?.trim() || profile.email || "Administrador";

  const items: AdminNavItem[] = [
    { href: "/admin", label: "Resumen", icon: "overview", exact: true, groupLabel: "Panel" },
    { href: "/admin/analitica", label: "Analítica y Leads", icon: "analytics" },
    {
      href: "/admin/miembros",
      label: "Miembros",
      icon: "members",
      excludePrefix: "/admin/miembros/analisis",
      dividerBefore: true,
      groupLabel: "Comunidad y Leads",
      badge: badges.submittedOrgs,
    },
    { href: "/admin/miembros/analisis", label: "Análisis de red", icon: "network" },
    { href: "/admin/respuestas", label: "Respuestas y Leads", icon: "leads", badge: badges.newLeads },
    { href: "/admin/formularios", label: "Formularios", icon: "forms" },
    { href: "/admin/blogs", label: "Blogs", icon: "blogs", dividerBefore: true, groupLabel: "Contenido" },
    { href: "/admin/eventos", label: "Eventos", icon: "events" },
    { href: "/admin/series", label: "Series", icon: "series" },
    { href: "/admin/tags", label: "Etiquetas", icon: "tags" },
    { href: "/admin/sedes", label: "Sedes", icon: "venues" },
    { href: "/admin/comentarios", label: "Comentarios", icon: "comments", badge: badges.pendingComments },
  ];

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
              {profile.full_name && profile.email ? (
                <small className={styles.userEmail}>{profile.email}</small>
              ) : null}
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
