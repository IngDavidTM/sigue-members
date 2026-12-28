import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, FolderKanban, PlayCircle, Radar, Users, Wallet } from "lucide-react";

import { getAuthenticatedProfile } from "@/lib/auth/authorization";
import { getPublicBlogListing } from "@/lib/content/public-queries";
import { memberCopy } from "@/lib/members/copy";
import { axisScores } from "@/lib/members/diagnostic";
import { listMemberDirectory } from "@/lib/members/directory-queries";
import { financeIndicators, yearSpending } from "@/lib/members/finance";
import { formatDayMonth } from "@/lib/members/format";
import { getMemberLocale } from "@/lib/members/locale";
import { completeness, stepProgress, STEPS } from "@/lib/members/organization";
import { organizationCopy } from "@/lib/members/organization-copy";
import { getMyOrganization } from "@/lib/members/organization-queries";
import { listMemberWebinars, listUpcomingMemberEvents } from "@/lib/members/queries";
import { axisInfo, axisLabel, SIGUE_AXES } from "@/lib/members/recordings";
import { buildMemberResources } from "@/lib/members/resources";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { listDiagnostics, listExpenses, listFinanceYears, listProjects, splitDiagnostics, whenAvailable } from "@/lib/members/workspace-queries";
import { createClient } from "@/lib/supabase/server";

import { RadarChart } from "./charts";
import styles from "./members.module.css";
import { ProgressRing } from "./ProgressRing";

export async function generateMetadata() {
  const copy = memberCopy(await getMemberLocale());
  return { title: `${copy.overview.title} | SIGUE Network` };
}

export default async function MemberOverviewPage() {
  const locale = await getMemberLocale();
  const copy = memberCopy(locale);
  const orgCopy = organizationCopy(locale);
  const ws = workspaceCopy(locale);
  const supabase = await createClient();

  const [profile, { data: { user } }, webinars, upcomingEvents, mine, blogListing, directory] = await Promise.all([
    getAuthenticatedProfile(),
    supabase.auth.getUser(),
    listMemberWebinars(locale, { limit: 4 }),
    listUpcomingMemberEvents(locale, { limit: 3 }),
    getMyOrganization(),
    getPublicBlogListing(locale),
    listMemberDirectory(),
  ]);

  const organization = mine.available ? mine.organization : null;
  const year = new Date().getFullYear();
  const work = organization
    ? await whenAvailable(() => Promise.all([
        listDiagnostics(organization.id),
        listFinanceYears(organization.id),
        listExpenses(organization.id, { year }),
        listProjects(organization.id),
      ]))
    : null;

  const latest = work ? splitDiagnostics(work[0]).latest : null;
  const summary = work ? work[1].find((item) => item.year === year) ?? null : null;
  const indicators = work ? financeIndicators(summary, yearSpending(summary, work[2], year)) : [];
  const activeProjects = work ? work[3].filter((project) => project.status === "active").length : 0;

  const steps = organization ? stepProgress(organization) : [];
  const completedSteps = steps.filter((step) => step.complete).length;
  const orgPercent = organization ? completeness(organization) : 0;

  const resources = buildMemberResources(locale, blogListing.cards);
  const resourceTypes = [
    copy.resources.kinds.template,
    copy.resources.kinds.guide,
    copy.resources.kinds.blog,
  ];

  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const greetingName = organization?.name || firstName;
  const lastAccess = user?.last_sign_in_at
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(user.last_sign_in_at))
    : copy.overview.never;

  const radarPoints = latest
    ? axisScores(latest).map((item) => ({
        id: item.axis,
        label: axisLabel(item.axis, locale) ?? item.axis,
        score: item.score,
      }))
    : SIGUE_AXES.map((axis, idx) => ({
        id: axis.id,
        label: axis[locale],
        score: [3.2, 2.4, 3.0, 2.8, 2.6][idx],
      }));

  const webinarBadges = webinars.length
    ? webinars.slice(0, 4).map((w) => {
        const info = axisInfo(w.axis) ?? SIGUE_AXES[1];
        return { key: w.eventId, letter: info.letter, color: info.color };
      })
    : SIGUE_AXES.slice(0, 3).map((a) => ({ key: a.id, letter: a.letter, color: a.color }));

  return (
    <main className={styles.content}>
      <div className={styles.bento}>
        {/* Hero block (span-8) */}
        <section className={`${styles.bentoHero} ${styles.span8}`}>
          <Image
            src="/images/home-members.avif"
            alt=""
            fill
            priority
            sizes="(max-width: 860px) 100vw, 66vw"
            className={styles.bentoHeroImage}
          />
          <div className={styles.bentoHeroScrim} aria-hidden="true" />
          <span className={styles.bentoHeroAccent} aria-hidden="true" />
          <div className={styles.bentoHeroBody}>
            <p className={styles.eyebrow}>{copy.overview.eyebrow}</p>
            <h1>{greetingName ? copy.overview.welcome(greetingName) : copy.overview.welcomeFallback}</h1>
            <p className={styles.bentoHeroTagline}>
              {locale === "en"
                ? "Connecting and strengthening organizations that transform communities."
                : "Conectamos y fortalecemos organizaciones que transforman comunidades."}
            </p>
            <p>{copy.overview.intro}</p>
            <div className={styles.bentoHeroActions}>
              <Link
                href={latest ? "/dashboard/recursos" : "/dashboard/diagnostico"}
                className={styles.heroPrimaryBtn}
              >
                {latest ? copy.overview.libraryCta : copy.overview.diagnosticCta}
              </Link>
              <div className={styles.heroAxisStrip} aria-label="SIGUE Scale-Up">
                {SIGUE_AXES.map((axis) => (
                  <span
                    key={axis.id}
                    className={styles.heroAxisDot}
                    style={{ "--axis": axis.color } as CSSProperties}
                    title={axis[locale]}
                  >
                    {axis.letter}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Organization progress ring card (span-4) */}
        {mine.available ? (
          <section className={`${styles.orgCard} ${styles.span4}`} aria-labelledby="org-card">
            {organization ? (
              <>
                <div>
                  <p className={styles.eyebrow}>{orgCopy.navLabel}</p>
                  <h2 id="org-card">
                    {organization.name}{" "}
                    <span className={styles.statusBadge} data-status={organization.status}>
                      {orgCopy.status[organization.status]}
                    </span>
                  </h2>
                  <p className={styles.muted}>{orgCopy.statusHelp[organization.status]}</p>
                </div>
                <div className={styles.orgCardSide}>
                  <div className={styles.ringRow}>
                    <ProgressRing
                      percent={orgPercent}
                      center={`${completedSteps}/${STEPS.length}`}
                      label={`${orgCopy.overview.progress}: ${orgPercent}% (${copy.overview.stepsDone(completedSteps, STEPS.length)})`}
                    />
                    <small>{copy.overview.stepsDone(completedSteps, STEPS.length)} · {orgPercent}%</small>
                  </div>
                  <Link href="/dashboard/organizacion" className={styles.outlineButton}>
                    {copy.overview.orgCardCta}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className={styles.eyebrow}>{orgCopy.navLabel}</p>
                  <h2 id="org-card">{orgCopy.create.title}</h2>
                  <p className={styles.muted}>{orgCopy.create.intro}</p>
                </div>
                <div className={styles.orgCardSide}>
                  <Link href="/dashboard/organizacion" className={styles.primaryCta}>
                    {orgCopy.create.submit}
                  </Link>
                </div>
              </>
            )}
          </section>
        ) : null}

        {/* Section heading */}
        <div className={`${styles.bentoSectionHeading} ${styles.span12}`}>
          <h2>{copy.overview.resourcesSection}</h2>
        </div>

        {/* Tile 1: Latest Webinars */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <span className={styles.tileIcon} style={{ "--axis": "#5d17eb", "--tint": "#ece4ff" } as CSSProperties}>
            <PlayCircle size={20} aria-hidden="true" />
          </span>
          <h3>{copy.overview.latestWebinars}</h3>
          <div className={styles.viz}>
            <div className={styles.stack} aria-hidden="true">
              {webinarBadges.map((badge) => (
                <span key={badge.key} style={{ "--axis": badge.color } as CSSProperties}>
                  {badge.letter}
                </span>
              ))}
            </div>
          </div>
          <p>{copy.overview.webinarsBlurb}</p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/webinars" className={styles.outlineButton}>
              {copy.overview.webinarsCta}
            </Link>
          </div>
        </article>

        {/* Tile 2: Resource Library */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <span className={styles.tileIcon} style={{ "--axis": "#502076", "--tint": "#efe6f6" } as CSSProperties}>
            <BookOpen size={20} aria-hidden="true" />
          </span>
          <h3>{copy.overview.libraryTitle}</h3>
          <div className={styles.viz}>
            <div className={styles.typeChips} aria-hidden="true">
              {resourceTypes.map((typeLabel) => (
                <span key={typeLabel}>{typeLabel}</span>
              ))}
              <span>{resources.length}</span>
            </div>
          </div>
          <p>{copy.overview.libraryBlurb}</p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/recursos" className={styles.outlineButton}>
              {copy.overview.libraryCta}
            </Link>
          </div>
        </article>

        {/* Tile 3: SIGUE Diagnostic */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <span className={styles.tileIcon} style={{ "--axis": "#ef1351", "--tint": "#ffe5f2" } as CSSProperties}>
            <Radar size={20} aria-hidden="true" />
          </span>
          <h3>{copy.overview.diagnosticTitle}</h3>
          <div className={styles.viz}>
            <RadarChart points={radarPoints} label={ws.diagnostic.radarLabel} mini />
            {latest?.overall ? (
              <span className={styles.pill}>{latest.overall.toFixed(1)} / 5</span>
            ) : null}
          </div>
          <p>{copy.overview.diagnosticBlurb}</p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/diagnostico" className={styles.outlineButton}>
              {latest ? ws.overview.diagnosticSee : copy.overview.diagnosticCta}
            </Link>
          </div>
        </article>

        {/* Agenda Strip (span-12) */}
        <section className={`${styles.tile} ${styles.span12}`} aria-labelledby="agenda-strip-title">
          <div className={styles.tileHead}>
            <h2 id="agenda-strip-title">{copy.overview.agendaTitle}</h2>
            <Link href="/dashboard/agenda" className={styles.textLink}>
              {copy.overview.agendaCta} →
            </Link>
          </div>
          {upcomingEvents.length ? (
            <div className={styles.agendaStrip}>
              {upcomingEvents.map((event) => {
                const { day, month } = formatDayMonth(event.startsAt, locale, event.timezone);
                return (
                  <Link key={event.id} href={`/dashboard/agenda#${event.id}`} className={styles.agendaStripCard}>
                    <span className={styles.dateBox} aria-hidden="true">
                      {day}
                      <small>{month}</small>
                    </span>
                    <span>
                      <small>{copy.agenda.modes[event.attendanceMode]}</small>
                      <strong>{event.title}</strong>
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className={styles.muted}>{copy.overview.agendaEmpty}</p>
          )}
        </section>

        {/* Workspace & Community strip */}
        <div className={`${styles.bentoSectionHeading} ${styles.span12}`}>
          <h2>{copy.overview.workspaceSection}</h2>
        </div>

        {/* Directory tile */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <span className={styles.tileIcon} style={{ "--axis": "#b41ba1", "--tint": "#f9e1f5" } as CSSProperties}>
            <Users size={20} aria-hidden="true" />
          </span>
          <h3>{copy.overview.directoryTitle}</h3>
          <p>
            {directory.available && directory.items.length > 0
              ? copy.overview.directoryBlurb(directory.items.length)
              : copy.overview.directoryEmptyBlurb}
          </p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/directorio" className={styles.outlineButton}>
              {copy.overview.directoryCta}
            </Link>
          </div>
        </article>

        {/* Projects tile */}
        <article className={`${styles.tile} ${styles.span4}`}>
          <span className={styles.tileIcon} style={{ "--axis": "#5d17eb", "--tint": "#ece4ff" } as CSSProperties}>
            <FolderKanban size={20} aria-hidden="true" />
          </span>
          <h3>{ws.overview.projects}</h3>
          {work ? (
            <>
              <p className={styles.bigNumber}>{activeProjects}</p>
              <p>{ws.overview.activeProjects(activeProjects)}</p>
            </>
          ) : (
            <p>{ws.needOrganization.body}</p>
          )}
          <div className={styles.tileFooter}>
            <Link href="/dashboard/proyectos" className={styles.outlineButton}>
              {ws.overview.projectsCta}
            </Link>
          </div>
        </article>

        {/* Finances / Account tile */}
        {work ? (
          <article className={`${styles.tile} ${styles.span4}`}>
            <span className={styles.tileIcon} style={{ "--axis": "#806392", "--tint": "#f1ecf4" } as CSSProperties}>
              <Wallet size={20} aria-hidden="true" />
            </span>
            <h3>{ws.overview.finances} {year}</h3>
            {indicators.length ? (
              <dl className={styles.facts}>
                {indicators.slice(0, 2).map((indicator) => (
                  <div key={indicator.id}>
                    <dt>{ws.finances.indicator[indicator.id].name}</dt>
                    <dd>
                      {indicator.value} {ws.finances.indicator[indicator.id].unit}{" "}
                      <span className={styles.levelTag} data-level={indicator.level}>
                        {ws.finances.level[indicator.level]}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>{ws.finances.indicatorsEmpty}</p>
            )}
            <div className={styles.tileFooter}>
              <Link href="/dashboard/finanzas" className={styles.outlineButton}>
                {indicators.length ? ws.finances.title : ws.overview.financesCta}
              </Link>
            </div>
          </article>
        ) : (
          <article className={`${styles.tile} ${styles.span4}`}>
            <h3>{copy.overview.account}</h3>
            <dl className={styles.facts}>
              <div>
                <dt>{copy.overview.email}</dt>
                <dd>{user?.email_confirmed_at ? copy.overview.confirmed : copy.overview.pending}</dd>
              </div>
              <div>
                <dt>{copy.overview.lastAccess}</dt>
                <dd>{lastAccess}</dd>
              </div>
            </dl>
          </article>
        )}
      </div>
    </main>
  );
}
