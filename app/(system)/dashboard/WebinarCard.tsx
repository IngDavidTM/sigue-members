/* eslint-disable @next/next/no-img-element -- event images come from several hosts, as on the public event pages */
import type { CSSProperties } from "react";
import Link from "next/link";
import { Play } from "lucide-react";

import type { MemberCopy } from "@/lib/members/copy";
import type { MemberWebinar } from "@/lib/members/queries";
import { axisInfo, axisLabel, type MemberLocale } from "@/lib/members/recordings";

import styles from "./members.module.css";

export function WebinarCard({ webinar, locale, copy }: { webinar: MemberWebinar; locale: MemberLocale; copy: MemberCopy }) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: webinar.timezone }).format(new Date(webinar.startsAt));
  const axis = axisLabel(webinar.axis, locale);
  const info = axisInfo(webinar.axis);
  const href = `/dashboard/webinars/${webinar.eventId}`;

  return (
    <article
      className={styles.webinarCard}
      style={{ "--axis": info?.color ?? "#502076", "--tint": info?.tint ?? "#efe6f6" } as CSSProperties}
    >
      <Link href={href} className={styles.webinarImage} tabIndex={-1} aria-hidden="true">
        {webinar.imageUrl ? <img src={webinar.imageUrl} alt="" loading="lazy" decoding="async" /> : null}
        <span className={styles.webinarPlayBadge}>
          <Play size={20} fill="currentColor" aria-hidden="true" />
        </span>
        {!webinar.imageUrl ? (
          <strong className={styles.webinarLetter}>{info?.letter ?? "S"}</strong>
        ) : null}
      </Link>
      <div className={styles.webinarBody}>
        <p className={styles.webinarMeta}>
          {axis ? (
            <span className={styles.axisTag} data-axis={webinar.axis ?? undefined}>
              {info?.letter ? `${info.letter} · ` : ""}{axis}
            </span>
          ) : null}
          <time dateTime={webinar.startsAt}>{date}</time>
        </p>
        <h3>
          <Link href={href}>{webinar.title}</Link>
        </h3>
        {webinar.excerpt ? <p className={styles.webinarExcerpt}>{webinar.excerpt}</p> : null}
        <Link href={href} className={styles.outlineButton}>
          {copy.webinars.watch}
        </Link>
      </div>
    </article>
  );
}
