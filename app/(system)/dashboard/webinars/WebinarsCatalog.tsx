"use client";

import { useMemo, useState } from "react";

import { memberCopy } from "@/lib/members/copy";
import type { MemberWebinar } from "@/lib/members/queries";
import { SIGUE_AXES, type MemberLocale } from "@/lib/members/recordings";
import { normalizeSearchText } from "@/lib/members/resources";
import type { SigueAxis } from "@/types/supabase";

import styles from "../members.module.css";
import { WebinarCard } from "../WebinarCard";

export function WebinarsCatalog({
  webinars,
  locale,
  initialAxis = "",
}: {
  webinars: MemberWebinar[];
  locale: MemberLocale;
  initialAxis?: SigueAxis | "";
}) {
  const copy = memberCopy(locale);
  const [query, setQuery] = useState("");
  const [axis, setAxis] = useState<SigueAxis | "">(initialAxis);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query);
    return webinars.filter((item) => {
      if (axis && item.axis !== axis) return false;
      if (!q) return true;
      return normalizeSearchText(`${item.title} ${item.excerpt ?? ""}`).includes(q);
    });
  }, [webinars, query, axis]);

  return (
    <>
      <div className={`${styles.catalogFilters} ${styles.catalogFiltersTwo}`}>
        <label className={styles.catalogFilterField} htmlFor="webinars-search">
          <span>{copy.searchLabel}</span>
          <input
            id="webinars-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.webinars.searchPlaceholder}
          />
        </label>

        <label className={styles.catalogFilterField} htmlFor="webinars-axis">
          <span>{copy.filterByAxis}</span>
          <select
            id="webinars-axis"
            value={axis}
            onChange={(event) => setAxis(event.target.value as SigueAxis | "")}
          >
            <option value="">{copy.webinars.allAxes}</option>
            {SIGUE_AXES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.letter} · {item[locale]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={styles.srOnly} aria-live="polite">
        {copy.resultsCount(filtered.length)}
      </p>

      {filtered.length ? (
        <div className={styles.webinarGrid}>
          {filtered.map((webinar) => (
            <WebinarCard key={webinar.eventId} webinar={webinar} locale={locale} copy={copy} />
          ))}
        </div>
      ) : (
        <p className={styles.empty}>{webinars.length ? copy.webinars.empty : copy.overview.noWebinars}</p>
      )}
    </>
  );
}
