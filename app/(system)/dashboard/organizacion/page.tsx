import type { CSSProperties } from "react";
import Link from "next/link";
import { Building2, Users } from "lucide-react";

import { getMemberLocale } from "@/lib/members/locale";
import {
  BENEFICIARY_RANGES, BUDGET_RANGES, canEdit, canSubmit, CAUSES, completeness, ENTITY_TYPES, INCOME_SOURCES,
  missingRequired, optionLabel, STAFF_RANGES, stepProgress, STEPS, VOLUNTEER_RANGES,
} from "@/lib/members/organization";
import { organizationCopy } from "@/lib/members/organization-copy";
import { getMyOrganization } from "@/lib/members/organization-queries";
import { SIGUE_AXES } from "@/lib/members/recordings";

import { MemberForm } from "../MemberForm";
import styles from "../members.module.css";
import { ProgressRing } from "../ProgressRing";
import { createOrganization, saveDirectorySettings, submitOrganization } from "./actions";

type Props = { searchParams: Promise<{ saved?: string; submitted?: string; joined?: string; directory?: string }> };

export async function generateMetadata() {
  const text = organizationCopy(await getMemberLocale());
  return { title: `${text.title} | SIGUE Network` };
}

export default async function OrganizationPage({ searchParams }: Props) {
  const [locale, mine, query] = await Promise.all([getMemberLocale(), getMyOrganization(), searchParams]);
  const text = organizationCopy(locale);

  if (!mine.available) {
    return (
      <main className={styles.content}>
        <section className={styles.hero}>
          <h1>{text.title}</h1>
          <p>{text.pendingMigration}</p>
        </section>
      </main>
    );
  }

  if (!mine.organization) {
    return (
      <main className={styles.content}>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>{text.navLabel}</p>
          <h1>{text.create.title}</h1>
          <p>{text.create.intro}</p>
        </section>
        <section className={`${styles.panel} ${styles.narrow}`}>
          <MemberForm action={createOrganization} submitLabel={text.create.submit} pendingLabel="…">
            <label className={styles.field}>
              <span className={styles.fieldLabel}>{text.create.name}</span>
              <input name="name" required maxLength={160} autoComplete="organization" />
            </label>
            <p className={styles.muted}>{text.create.privacy}</p>
          </MemberForm>
        </section>
        <div className={styles.twoColGrid}>
          <article className={styles.panel}>
            <p className={styles.eyebrow}>{text.overview.membershipEyebrow}</p>
            <h2>{text.overview.membershipTitle}</h2>
            <p className={styles.muted}>{text.overview.membershipBody}</p>
            <div className={styles.tileFooter}>
              <Link href={`/${locale}/miembros-sigue`} className={styles.outlineButton}>{text.overview.membershipCta}</Link>
            </div>
          </article>
          <article className={styles.panel}>
            <p className={styles.eyebrow}>{text.overview.scaleUpEyebrow}</p>
            <h2>{text.overview.scaleUpTitle}</h2>
            <p className={styles.muted}>{text.overview.scaleUpBody}</p>
            <div className={styles.tileFooter}>
              <Link href={`/${locale}/sigue-tracks`} className={styles.outlineButton}>{text.overview.scaleUpTracksCta}</Link>
            </div>
          </article>
        </div>
      </main>
    );
  }

  const org = mine.organization;
  const editable = canEdit(mine.role);
  const percent = completeness(org);
  const progress = stepProgress(org);
  const completedSteps = progress.filter((item) => item.complete).length;
  const missing = missingRequired(org);
  const nextStep = progress.find((item) => !item.complete)?.step ?? STEPS[0];
  const f = text.fields;
  const none = text.overview.notProvided;
  const income = Object.entries(org.income_mix ?? {})
    .map(([key, value]) => `${optionLabel(INCOME_SOURCES, key, locale) ?? key} ${value}%`).join(" · ");
  const expenses = org.expense_programs_pct === null ? null
    : `${f.expense_programs_pct} ${org.expense_programs_pct}% · ${f.expense_admin_pct} ${org.expense_admin_pct ?? 0}% · ${f.expense_fundraising_pct} ${org.expense_fundraising_pct ?? 0}%`;
  const yesNo = (value: boolean | null) => (value === null ? null : value ? text.yes : text.no);

  const directoryStatus = org.directory_visible
    ? org.status === "approved"
      ? text.directory.statusLive
      : text.directory.statusWaitingApproval
    : text.directory.statusHidden;

  const sections = [
    { step: "identidad" as const, rows: [
      [f.name, org.name], [f.entity_type, optionLabel(ENTITY_TYPES, org.entity_type, locale)],
      [f.country, [org.city, org.country].filter(Boolean).join(", ") || null], [f.founded_year, org.founded_year?.toString() ?? null],
      [f.tax_id, org.tax_id], [f.website, org.website],
    ] },
    { step: "mision" as const, rows: [
      [f.mission, org.mission], [f.causes, org.causes.map((cause) => optionLabel(CAUSES, cause, locale)).filter(Boolean).join(", ") || null],
      [f.populations, org.populations], [f.beneficiaries_range, optionLabel(BENEFICIARY_RANGES, org.beneficiaries_range, locale)],
    ] },
    { step: "equipo" as const, rows: [
      [f.paid_staff_range, optionLabel(STAFF_RANGES, org.paid_staff_range, locale)], [f.volunteers_range, optionLabel(VOLUNTEER_RANGES, org.volunteers_range, locale)],
      [f.has_board, yesNo(org.has_board)], [f.contact_name, [org.contact_name, org.contact_email].filter(Boolean).join(" · ") || null],
    ] },
    { step: "finanzas" as const, rows: [
      [f.annual_budget_range, org.annual_budget_range ? `${optionLabel(BUDGET_RANGES, org.annual_budget_range, locale)} ${org.budget_currency}` : null],
      [f.income_mix, income || null], [f.expenses, expenses], [f.has_financial_statements, yesNo(org.has_financial_statements)],
    ] },
  ];

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>{text.title}</p>
        <h1>{org.name}</h1>
        <p>
          <span className={styles.statusBadge} data-status={org.status}>{text.status[org.status]}</span>{" "}
          {text.statusHelp[org.status]}
        </p>
      </section>

      {query.saved ? <p className={styles.notice} role="status">{text.saved}</p> : null}
      {query.submitted ? <p className={styles.notice} role="status">{text.overview.submitted}</p> : null}
      {query.joined ? <p className={styles.notice} role="status">{text.invitation.accepted}</p> : null}
      {query.directory ? <p className={styles.notice} role="status">{text.directory.saved}</p> : null}
      {org.review_message && org.status !== "submitted" ? (
        <section className={styles.reviewMessage}>
          <h2>{text.overview.message}</h2>
          <p>{org.review_message}</p>
        </section>
      ) : null}

      {/* Top 2-card summary (Progress Ring + Accompaniment with context) */}
      <div className={styles.twoColGrid}>
        <section className={styles.panel}>
          <span className={styles.tileIcon} style={{ "--axis": "#502076", "--tint": "#efe6f6" } as CSSProperties}>
            <Building2 size={20} aria-hidden="true" />
          </span>
          <h2>{org.name}</h2>
          <p className={styles.muted}>
            {[org.city, org.country].filter(Boolean).join(", ") || text.status[org.status]}
          </p>
          <div className={styles.ringRow}>
            <ProgressRing
              percent={percent}
              center={`${completedSteps}/${STEPS.length}`}
              label={`${text.overview.progress}: ${percent}% (${text.overview.stepsDone(completedSteps, STEPS.length)})`}
            />
            <div>
              <strong>{text.overview.progress}: {percent}%</strong>
              <br />
              <small>{text.overview.stepsDone(completedSteps, STEPS.length)}</small>
            </div>
          </div>
          {editable ? (
            <div className={styles.tileFooter}>
              <Link href={`/dashboard/organizacion/editar/${nextStep}`} className={styles.outlineButton}>
                {percent < 100 ? text.overview.continue : text.overview.edit}
              </Link>
            </div>
          ) : null}
        </section>

        <section className={styles.panel}>
          <span className={styles.tileIcon} style={{ "--axis": "#5d17eb", "--tint": "#ece4ff" } as CSSProperties}>
            <Users size={20} aria-hidden="true" />
          </span>
          <h2>{text.overview.contextTitle}</h2>
          <p className={styles.muted}>{text.overview.contextBody}</p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/diagnostico" className={styles.outlineButton}>
              {text.overview.contextCta}
            </Link>
          </div>
        </section>
      </div>

      {/* Membership application vs Scale-Up clarity cards */}
      <div className={styles.twoColGrid}>
        <section className={styles.panel}>
          <p className={styles.eyebrow}>{text.overview.membershipEyebrow}</p>
          <h3>{text.overview.membershipTitle}</h3>
          <p className={styles.muted}>{text.overview.membershipBody}</p>
          {editable && canSubmit(org.status) ? (
            missing.length ? (
              <div>
                <p><strong>{text.overview.missing}</strong></p>
                <ul className={styles.soonList}>
                  {missing.map((field) => <li key={field}>{f[field as keyof typeof f] as string}</li>)}
                </ul>
              </div>
            ) : (
              <MemberForm action={submitOrganization} submitLabel={text.overview.submit} pendingLabel="…">
                <label className={styles.consent}>
                  <input type="checkbox" name="consent" />
                  <span>{text.overview.consent}</span>
                </label>
              </MemberForm>
            )
          ) : (
            <div className={styles.tileFooter}>
              <span className={styles.statusBadge} data-status={org.status}>{text.status[org.status]}</span>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <p className={styles.eyebrow}>{text.overview.scaleUpEyebrow}</p>
          <h3>{text.overview.scaleUpTitle}</h3>
          <p className={styles.muted}>{text.overview.scaleUpBody}</p>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/diagnostico" className={styles.outlineButton}>
              {text.overview.scaleUpCta}
            </Link>
            <Link href={`/${locale}/sigue-tracks`} className={styles.textLink}>
              {text.overview.scaleUpTracksCta} →
            </Link>
          </div>
        </section>
      </div>

      {/* 4 onboarding summary cards */}
      <div className={styles.summaryGrid}>
        {sections.map((section) => (
          <section key={section.step} className={styles.panel}>
            <div className={styles.sectionHeading}>
              <h2>{text.steps[section.step]}</h2>
              {editable ? (
                <Link href={`/dashboard/organizacion/editar/${section.step}`} className={styles.textLink}>
                  {text.overview.edit}
                </Link>
              ) : null}
            </div>
            <dl className={styles.facts}>
              {section.rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd className={value ? undefined : styles.missingValue}>{value || none}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {/* Directory opt-in & Team */}
      <div className={styles.twoColGrid}>
        <section id="directorio" className={styles.panel}>
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.eyebrow}>{text.directory.eyebrow}</p>
              <h2>{text.directory.title}</h2>
            </div>
            <span className={styles.pill}>{directoryStatus}</span>
          </div>
          <p className={styles.muted}>{text.directory.intro}</p>
          {editable ? (
            <MemberForm action={saveDirectorySettings} submitLabel={text.directory.save} pendingLabel="…">
              <label className={styles.consent}>
                <input type="checkbox" name="directory_visible" defaultChecked={Boolean(org.directory_visible)} />
                <span className={styles.consentBody}>
                  <strong>{text.directory.visibleLabel}</strong>
                  <small>{text.directory.visibleHint}</small>
                </span>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{text.directory.axisLabel}</span>
                <select name="directory_axis" defaultValue={org.directory_axis ?? ""}>
                  <option value="">{text.directory.axisAuto}</option>
                  {SIGUE_AXES.map((axis) => (
                    <option key={axis.id} value={axis.id}>
                      {axis.letter} · {axis[locale]}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  {text.directory.summaryLabel}
                  <small>{text.directory.summaryHelp}</small>
                </span>
                <textarea
                  name="directory_summary"
                  rows={3}
                  maxLength={400}
                  defaultValue={org.directory_summary ?? ""}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  {text.directory.collaborationLabel}
                  <small>{text.directory.collaborationHelp}</small>
                </span>
                <textarea
                  name="directory_collaboration"
                  rows={2}
                  maxLength={400}
                  defaultValue={org.directory_collaboration ?? ""}
                />
              </label>

              <label className={styles.consent}>
                <input type="checkbox" name="directory_show_contact" defaultChecked={Boolean(org.directory_show_contact)} />
                <span className={styles.consentBody}>
                  <strong>{text.directory.showContactLabel}</strong>
                  <small>{text.directory.showContactHint}</small>
                </span>
              </label>
            </MemberForm>
          ) : (
            <div className={styles.tileFooter}>
              <Link href="/dashboard/directorio" className={styles.outlineButton}>
                {text.directory.viewDirectory}
              </Link>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2>{text.overview.team}</h2>
          <ul className={styles.teamList}>
            {mine.team.map((member) => (
              <li key={member.userId}>
                <span>
                  {member.name || member.email}
                  {member.isYou ? ` (${text.team.you})` : ""}
                </span>
                <small>{text.roles[member.role]}</small>
              </li>
            ))}
          </ul>
          <div className={styles.tileFooter}>
            <Link href="/dashboard/organizacion/equipo" className={styles.outlineButton}>
              {text.overview.manageTeam}
            </Link>
            <Link href="/dashboard/directorio" className={styles.textLink}>
              {text.directory.viewDirectory} →
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
