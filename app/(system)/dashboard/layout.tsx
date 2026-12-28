import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";

import { PageViewTracker } from "@/app/components/analytics/PageViewTracker";
import { requireUser } from "@/lib/auth/authorization";
import { memberCopy } from "@/lib/members/copy";
import { organizationCopy } from "@/lib/members/organization-copy";
import { getMemberLocale } from "@/lib/members/locale";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { logout } from "@/services/auth/logout";

import { setMemberLocale } from "./actions";
import { MemberNav, type MemberNavItem } from "./MemberNav";
import styles from "./members.module.css";

export const metadata: Metadata = {
  title: "Área de miembros | SIGUE Network",
  robots: { index: false, follow: false },
};

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const [profile, locale] = await Promise.all([requireUser(), getMemberLocale()]);
  const copy = memberCopy(locale);
  const workspace = workspaceCopy(locale);
  const items: MemberNavItem[] = [
    { href: "/dashboard", label: copy.nav.overview, icon: "overview", exact: true },
    { href: "/dashboard/organizacion", label: organizationCopy(locale).navLabel, icon: "organization" },
    { href: "/dashboard/diagnostico", label: workspace.nav.diagnostic, icon: "diagnostic" },
    { href: "/dashboard/recursos", label: copy.nav.resources, icon: "resources", dividerBefore: true },
    { href: "/dashboard/webinars", label: copy.nav.webinars, icon: "webinars" },
    { href: "/dashboard/directorio", label: copy.nav.directory, icon: "directory" },
    { href: "/dashboard/agenda", label: copy.nav.agenda, icon: "agenda" },
    { href: "/dashboard/proyectos", label: workspace.nav.projects, icon: "projects", dividerBefore: true },
    { href: "/dashboard/finanzas", label: workspace.nav.finances, icon: "finances" },
    ...(profile.role === "admin"
      ? [{ href: "/admin", label: copy.nav.admin, icon: "admin" as const, external: true, dividerBefore: true }]
      : []),
  ];
  const name = profile.full_name?.trim() || profile.email || "";

  return (
    <div className={styles.layout} lang={locale}>
      <a href="#member-content" className={styles.skipLink}>
        {locale === "en" ? "Skip to main content" : "Saltar al contenido principal"}
      </a>
      <PageViewTracker />
      <aside className={styles.sidebar}>
        <Link href="/dashboard" className={styles.brand} aria-label={`SIGUE ${copy.areaName}`}>
          <span className={styles.brandLogoTile}>
            <Image src="/images/home-2026/logo-transparent.png" alt="" width={28} height={34} priority />
          </span>
          <div>
            <strong>SIGUE</strong>
            <span>{copy.areaName}</span>
          </div>
        </Link>
        <MemberNav items={items} label={copy.areaName} />
        <div className={styles.sidebarFooter}>
          <Link href={`/${locale}`} className={`${styles.footerButton} ${styles.footerButtonMuted}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{copy.publicSite}</span>
          </Link>
          <form action={setMemberLocale} className={styles.mobileOnlyLocale}>
            <input type="hidden" name="locale" value={locale === "es" ? "en" : "es"} />
            <button className={styles.footerButton} type="submit" aria-label={`${copy.language}: ${copy.switchTo}`}>
              {copy.switchTo}
            </button>
          </form>
          <form action={logout}>
            <button className={styles.footerButton} type="submit">
              <LogOut size={17} aria-hidden="true" />
              <span>{copy.logout}</span>
            </button>
          </form>
        </div>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarBrandPill}>
            <span className={styles.topbarDot} aria-hidden="true" />
            <span>SIGUE Network · {copy.areaName}</span>
          </div>

          <div className={styles.topbarRight}>
            <div className={styles.localePill} role="group" aria-label={copy.language}>
              <form action={setMemberLocale}>
                <input type="hidden" name="locale" value="es" />
                <button
                  type="submit"
                  className={locale === "es" ? styles.localePillActive : undefined}
                  aria-pressed={locale === "es"}
                >
                  ES
                </button>
              </form>
              <form action={setMemberLocale}>
                <input type="hidden" name="locale" value="en" />
                <button
                  type="submit"
                  className={locale === "en" ? styles.localePillActive : undefined}
                  aria-pressed={locale === "en"}
                >
                  EN
                </button>
              </form>
            </div>

            <div className={styles.topbarUser}>
              <span className={styles.avatar} aria-hidden="true">
                {(name.charAt(0) || "U").toUpperCase()}
              </span>
              <span className={styles.userName}>{name}</span>
            </div>
          </div>
        </header>
        <div id="member-content" tabIndex={-1}>
          {children}
        </div>
      </div>
    </div>
  );
}
