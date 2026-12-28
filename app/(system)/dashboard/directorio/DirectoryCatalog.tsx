"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { ExternalLink, Globe, Mail } from "lucide-react";

import { memberCopy } from "@/lib/members/copy";
import { filterDirectory, organizationInitials, resolveDirectoryAxis } from "@/lib/members/directory";
import { safeHttpUrl, safeMailto } from "@/lib/members/format";
import { CAUSES, ENTITY_TYPES, optionLabel } from "@/lib/members/organization";
import { axisInfo, SIGUE_AXES, type MemberLocale } from "@/lib/members/recordings";
import type { DirectoryOrganizationRow, SigueAxis } from "@/types/supabase";

import { DetailDialog } from "../DetailDialog";
import styles from "../members.module.css";

export function DirectoryCatalog({
  items,
  locale,
  initialAxis = "",
}: {
  items: DirectoryOrganizationRow[];
  locale: MemberLocale;
  initialAxis?: SigueAxis | "";
}) {
  const copy = memberCopy(locale);
  const [query, setQuery] = useState("");
  const [axis, setAxis] = useState<SigueAxis | "">(initialAxis);
  const [country, setCountry] = useState("");
  const [selected, setSelected] = useState<DirectoryOrganizationRow | null>(null);

  const countries = useMemo(() => {
    const set = new Set(items.map((item) => item.country?.trim()).filter((v): v is string => Boolean(v)));
    return [...set].sort((a, b) => a.localeCompare(b, locale));
  }, [items, locale]);

  const filtered = useMemo(
    () => filterDirectory(items, { query, axis, country }),
    [items, query, axis, country],
  );

  const selectedAxis = selected ? axisInfo(resolveDirectoryAxis(selected)) : null;

  return (
    <>
      <div className={styles.catalogFilters}>
        <label className={styles.catalogFilterField} htmlFor="directory-search">
          <span>{copy.searchLabel}</span>
          <input
            id="directory-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.directory.searchPlaceholder}
          />
        </label>

        <label className={styles.catalogFilterField} htmlFor="directory-axis">
          <span>{copy.filterByAxis}</span>
          <select
            id="directory-axis"
            value={axis}
            onChange={(event) => setAxis(event.target.value as SigueAxis | "")}
          >
            <option value="">{copy.allAxes}</option>
            {SIGUE_AXES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.letter} · {item[locale]}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.catalogFilterField} htmlFor="directory-country">
          <span>{copy.directory.filterByCountry}</span>
          <select
            id="directory-country"
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          >
            <option value="">{copy.directory.allCountries}</option>
            {countries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={styles.srOnly} aria-live="polite">
        {copy.resultsCount(filtered.length)}
      </p>

      {filtered.length ? (
        <div className={styles.catalogGrid}>
          {filtered.map((org) => {
            const resolvedAxis = resolveDirectoryAxis(org);
            const info = axisInfo(resolvedAxis) ?? SIGUE_AXES[0];
            const primaryCause = org.causes[0] ? optionLabel(CAUSES, org.causes[0], locale) : null;
            const metaLine = [org.country, primaryCause].filter(Boolean).join(" · ");
            const summary = org.directory_summary || org.mission || "";

            return (
              <article
                key={org.id}
                className={styles.catalogCard}
                style={{ "--axis": info.color, "--tint": info.tint } as CSSProperties}
              >
                <span className={styles.orgInitials} aria-hidden="true">
                  {organizationInitials(org.name)}
                </span>
                <div className={styles.cardMetaRow}>
                  <span className={styles.axisTag} data-axis={resolvedAxis}>
                    {info.letter} · {info[locale]}
                  </span>
                  {metaLine ? <span>{metaLine}</span> : null}
                </div>
                <h3>{org.name}</h3>
                {summary ? <p className={styles.webinarExcerpt}>{summary}</p> : null}
                <div className={styles.tileFooter}>
                  <button type="button" className={styles.outlineButton} onClick={() => setSelected(org)}>
                    {copy.directory.openProfile}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className={styles.empty}>{items.length ? copy.noResults : copy.directory.empty}</p>
      )}

      <DetailDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        eyebrow={
          selected && selectedAxis
            ? `${selectedAxis[locale]}${selected.country ? ` · ${selected.country}` : ""}`
            : null
        }
        title={selected?.name ?? ""}
        closeLabel={copy.close}
        actions={
          <button type="button" className={styles.outlineButton} onClick={() => setSelected(null)}>
            {copy.close}
          </button>
        }
      >
        {selected ? (
          <>
            {selected.directory_summary ? <p>{selected.directory_summary}</p> : null}
            <dl className={styles.facts}>
              {selected.city || selected.country ? (
                <div>
                  <dt>{copy.directory.fields.location}</dt>
                  <dd>{[selected.city, selected.country].filter(Boolean).join(", ")}</dd>
                </div>
              ) : null}
              {selected.entity_type ? (
                <div>
                  <dt>{copy.directory.fields.entityType}</dt>
                  <dd>{optionLabel(ENTITY_TYPES, selected.entity_type, locale) ?? selected.entity_type}</dd>
                </div>
              ) : null}
              {selected.causes.length ? (
                <div>
                  <dt>{copy.directory.fields.causes}</dt>
                  <dd>{selected.causes.map((c) => optionLabel(CAUSES, c, locale) ?? c).join(", ")}</dd>
                </div>
              ) : null}
              {selected.mission && selected.mission !== selected.directory_summary ? (
                <div>
                  <dt>{copy.directory.fields.mission}</dt>
                  <dd>{selected.mission}</dd>
                </div>
              ) : null}
              {selected.populations ? (
                <div>
                  <dt>{copy.directory.fields.populations}</dt>
                  <dd>{selected.populations}</dd>
                </div>
              ) : null}
              {selected.regions ? (
                <div>
                  <dt>{copy.directory.fields.regions}</dt>
                  <dd>{selected.regions}</dd>
                </div>
              ) : null}
              {selected.directory_collaboration ? (
                <div>
                  <dt>{copy.directory.fields.collaboration}</dt>
                  <dd>{selected.directory_collaboration}</dd>
                </div>
              ) : null}
              <div>
                <dt>{copy.directory.fields.contact}</dt>
                <dd>
                  {safeMailto(selected.contact_email) ? (
                    <a href={safeMailto(selected.contact_email)!} className={styles.textLink}>
                      <Mail size={15} aria-hidden="true" />
                      <span>
                        {selected.contact_name ? `${selected.contact_name} · ` : ""}
                        {selected.contact_email}
                      </span>
                    </a>
                  ) : (
                    <span className={styles.muted}>{copy.directory.fields.contactPrivate}</span>
                  )}
                </dd>
              </div>
              {safeHttpUrl(selected.website) || safeHttpUrl(selected.social_url) ? (
                <div>
                  <dt>{copy.directory.fields.links}</dt>
                  <dd className={styles.tileFooter}>
                    {safeHttpUrl(selected.website) ? (
                      <a href={safeHttpUrl(selected.website)!} target="_blank" rel="noopener noreferrer" className={styles.outlineButton}>
                        <Globe size={15} aria-hidden="true" />
                        <span>{copy.directory.fields.website}</span>
                      </a>
                    ) : null}
                    {safeHttpUrl(selected.social_url) ? (
                      <a href={safeHttpUrl(selected.social_url)!} target="_blank" rel="noopener noreferrer" className={styles.outlineButton}>
                        <span>{copy.directory.fields.social}</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>
          </>
        ) : null}
      </DetailDialog>
    </>
  );
}
