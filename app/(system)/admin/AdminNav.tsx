"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  FolderTree,
  Gauge,
  Inbox,
  MapPin,
  MessageSquareText,
  Radar,
  Shield,
  Tags,
  Users,
} from "lucide-react";

import styles from "./admin.module.css";

export type AdminNavIcon =
  | "overview"
  | "analytics"
  | "members"
  | "network"
  | "leads"
  | "forms"
  | "blogs"
  | "events"
  | "series"
  | "tags"
  | "venues"
  | "comments"
  | "users"
  | "roles";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: AdminNavIcon;
  exact?: boolean;
  excludePrefix?: string;
  groupLabel?: string;
  dividerBefore?: boolean;
  badge?: number;
};

const icons: Record<AdminNavIcon, typeof Gauge> = {
  overview: Gauge,
  analytics: BarChart3,
  members: Building2,
  network: Radar,
  leads: Inbox,
  forms: ClipboardList,
  blogs: FileText,
  events: CalendarDays,
  series: FolderTree,
  tags: Tags,
  venues: MapPin,
  comments: MessageSquareText,
  users: Users,
  roles: Shield,
};

export function AdminNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav className={styles.nav} aria-label="Navegación administrativa">
      {items.map((item) => {
        const Icon = icons[item.icon];
        const matchesRoute = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const excluded = item.excludePrefix
          ? pathname === item.excludePrefix || pathname.startsWith(`${item.excludePrefix}/`)
          : false;
        const active = matchesRoute && !excluded;

        return (
          <div key={item.href} className={styles.navEntry}>
            {item.dividerBefore ? <div className={styles.navDivider} role="separator" /> : null}
            {item.groupLabel ? <span className={styles.navGroupLabel}>{item.groupLabel}</span> : null}
            <Link
              href={item.href}
              className={`${styles.navItem} ${active ? styles.navItemActive : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              <span className={styles.navLabel}>{item.label}</span>
              {typeof item.badge === "number" && item.badge > 0 ? (
                <span className={styles.navBadge} aria-label={`${item.badge} pendientes`}>
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              ) : null}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
