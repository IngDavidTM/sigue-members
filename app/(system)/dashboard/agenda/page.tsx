import Link from "next/link";

import { memberCopy } from "@/lib/members/copy";
import { getMemberLocale } from "@/lib/members/locale";
import { listMemberWebinars, listUpcomingMemberEvents } from "@/lib/members/queries";

import styles from "../members.module.css";
import { WebinarCard } from "../WebinarCard";
import { AgendaList } from "./AgendaList";

export async function generateMetadata() {
  const copy = memberCopy(await getMemberLocale());
  return { title: `${copy.agenda.title} | SIGUE Network` };
}

export default async function MemberAgendaPage() {
  const locale = await getMemberLocale();
  const copy = memberCopy(locale);

  const [upcomingEvents, recentWebinars] = await Promise.all([
    listUpcomingMemberEvents(locale),
    listMemberWebinars(locale, { limit: 3 }),
  ]);

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <div className={styles.pageHeaderRow}>
          <div>
            <p className={styles.eyebrow}>{copy.agenda.eyebrow}</p>
            <h1>{copy.agenda.title}</h1>
            <p>{copy.agenda.intro}</p>
          </div>
          <Link href={`/${locale}/eventos`} className={styles.outlineButton}>
            {copy.agenda.publicPage}
          </Link>
        </div>
      </section>

      <AgendaList events={upcomingEvents} locale={locale} />

      <div className={styles.infoBand}>{copy.agenda.note}</div>

      {recentWebinars.length ? (
        <section aria-labelledby="recent-recordings">
          <div className={styles.sectionHeading}>
            <h2 id="recent-recordings">{copy.agenda.pastTitle}</h2>
            <Link href="/dashboard/webinars" className={styles.textLink}>
              {copy.overview.seeAll} →
            </Link>
          </div>
          <div className={styles.webinarGrid}>
            {recentWebinars.map((webinar) => (
              <WebinarCard key={webinar.eventId} webinar={webinar} locale={locale} copy={copy} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
