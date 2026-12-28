"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Building2,
  CalendarDays,
  FolderKanban,
  LayoutDashboard,
  PlayCircle,
  Radar,
  Settings,
  Users,
  Wallet,
} from "lucide-react";

import styles from "./members.module.css";

export type MemberNavIcon =
  | "overview"
  | "organization"
  | "diagnostic"
  | "resources"
  | "webinars"
  | "directory"
  | "agenda"
  | "projects"
  | "finances"
  | "admin";

export type MemberNavItem = {
  href: string;
  label: string;
  icon: MemberNavIcon;
  exact?: boolean;
  external?: boolean;
  dividerBefore?: boolean;
};

const icons: Record<MemberNavIcon, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  organization: Building2,
  diagnostic: Radar,
  resources: BookOpen,
  webinars: PlayCircle,
  directory: Users,
  agenda: CalendarDays,
  projects: FolderKanban,
  finances: Wallet,
  admin: Settings,
};

export function MemberNav({ items, label }: { items: MemberNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label={label}>
      {items.map((item) => {
        const Icon = icons[item.icon];
        const active =
          !item.external &&
          (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <div key={item.href}>
            {item.dividerBefore ? <div className={styles.navDivider} role="separator" /> : null}
            <Link
              href={item.href}
              className={`${styles.navItem} ${active ? styles.navItemActive : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
