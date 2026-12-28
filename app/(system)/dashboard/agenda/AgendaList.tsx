"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Video } from "lucide-react";

import { memberCopy } from "@/lib/members/copy";
import { formatDayMonth, safeHttpUrl } from "@/lib/members/format";
import type { MemberUpcomingEvent } from "@/lib/members/queries";
import type { MemberLocale } from "@/lib/members/recordings";

import { DetailDialog } from "../DetailDialog";
import styles from "../members.module.css";

function formatFullSchedule(event: MemberUpcomingEvent, locale: MemberLocale) {
  const start = new Date(event.startsAt);
  if (event.allDay) {
    return new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: event.timezone }).format(start);
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: event.timezone,
  }).format(start);
}

export function AgendaList({
  events,
  locale,
}: {
  events: MemberUpcomingEvent[];
  locale: MemberLocale;
}) {
  const copy = memberCopy(locale);
  const [selected, setSelected] = useState<MemberUpcomingEvent | null>(null);

  if (!events.length) {
    return <p className={styles.empty}>{copy.agenda.emptyUpcoming}</p>;
  }

  return (
    <>
      <section className={styles.agendaList} aria-label={copy.agenda.upcomingTitle}>
        {events.map((event) => {
          const { day, month } = formatDayMonth(event.startsAt, locale, event.timezone);
          const modeLabel = copy.agenda.modes[event.attendanceMode];
          return (
            <article key={event.id} id={event.id} className={styles.agendaEvent}>
              <div className={styles.dateBox} aria-label={`${day} ${month}`}>
                {day}
                <small>{month}</small>
              </div>
              <div>
                <p className={styles.eyebrow}>
                  {modeLabel} · {event.isFree ? copy.agenda.free : copy.agenda.paid}
                </p>
                <h3>{event.title}</h3>
                {event.excerpt ? <p>{event.excerpt}</p> : null}
              </div>
              <button type="button" className={styles.outlineButton} onClick={() => setSelected(event)}>
                {copy.agenda.detail}
              </button>
            </article>
          );
        })}
      </section>

      <DetailDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        eyebrow={selected ? copy.agenda.modes[selected.attendanceMode] : null}
        title={selected?.title ?? ""}
        closeLabel={copy.close}
        actions={
          selected ? (
            <>
              <Link href={selected.publicPath} className={styles.outlineButton}>
                {copy.agenda.publicPage}
              </Link>
              {safeHttpUrl(selected.virtualUrl) ? (
                <a href={safeHttpUrl(selected.virtualUrl)!} target="_blank" rel="noopener noreferrer" className={styles.outlineButton}>
                  <Video size={15} aria-hidden="true" />
                  <span>{copy.agenda.joinVirtual}</span>
                </a>
              ) : null}
              {safeHttpUrl(selected.registrationUrl) ? (
                <a href={safeHttpUrl(selected.registrationUrl)!} target="_blank" rel="noopener noreferrer" className={styles.primaryCta}>
                  <span>{copy.agenda.register}</span>
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              ) : null}
            </>
          ) : null
        }
      >
        {selected ? (
          <>
            {selected.excerpt ? <p>{selected.excerpt}</p> : null}
            <dl className={styles.facts}>
              <div>
                <dt>{copy.agenda.schedule}</dt>
                <dd>{formatFullSchedule(selected, locale)} ({selected.timezone})</dd>
              </div>
              {selected.venueLabel ? (
                <div>
                  <dt>{copy.agenda.venue}</dt>
                  <dd>{selected.venueLabel}</dd>
                </div>
              ) : null}
            </dl>
          </>
        ) : null}
      </DetailDialog>
    </>
  );
}
