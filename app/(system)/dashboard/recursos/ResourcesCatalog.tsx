"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { BookOpen, Download, ExternalLink, FileSpreadsheet, FileText, Paperclip } from "lucide-react";

import { memberCopy } from "@/lib/members/copy";
import { axisInfo, SIGUE_AXES, type MemberLocale } from "@/lib/members/recordings";
import { filterMemberResources, type MemberResource, type ResourceKind } from "@/lib/members/resources";
import type { SigueAxis } from "@/types/supabase";

import { DetailDialog } from "../DetailDialog";
import styles from "../members.module.css";

function KindIcon({ kind }: { kind: ResourceKind }) {
  if (kind === "template") return <FileSpreadsheet size={20} aria-hidden="true" />;
  if (kind === "guide") return <FileText size={20} aria-hidden="true" />;
  if (kind === "material") return <Paperclip size={20} aria-hidden="true" />;
  return <BookOpen size={20} aria-hidden="true" />;
}

export function ResourcesCatalog({
  items,
  locale,
  initialAxis = "",
}: {
  items: MemberResource[];
  locale: MemberLocale;
  initialAxis?: SigueAxis | "";
}) {
  const copy = memberCopy(locale);
  const [query, setQuery] = useState("");
  const [axis, setAxis] = useState<SigueAxis | "">(initialAxis);
  const [kind, setKind] = useState<ResourceKind | "">("");
  const [selected, setSelected] = useState<MemberResource | null>(null);

  const filtered = useMemo(
    () => filterMemberResources(items, { query, axis, kind }),
    [items, query, axis, kind],
  );

  const selectedAxis = selected ? axisInfo(selected.axis) : null;

  return (
    <>
      <div className={styles.catalogFilters}>
        <label className={styles.catalogFilterField} htmlFor="resources-search">
          <span>{copy.searchLabel}</span>
          <input
            id="resources-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.resources.searchPlaceholder}
          />
        </label>

        <label className={styles.catalogFilterField} htmlFor="resources-axis">
          <span>{copy.filterByAxis}</span>
          <select
            id="resources-axis"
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

        <label className={styles.catalogFilterField} htmlFor="resources-kind">
          <span>{copy.resources.filterByType}</span>
          <select
            id="resources-kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as ResourceKind | "")}
          >
            <option value="">{copy.resources.allTypes}</option>
            {(["template", "guide", "material", "blog"] as ResourceKind[]).map((key) => (
              <option key={key} value={key}>
                {copy.resources.kinds[key]}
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
          {filtered.map((item) => {
            const info = axisInfo(item.axis) ?? SIGUE_AXES[0];
            return (
              <article
                key={item.id}
                className={styles.catalogCard}
                style={{ "--axis": info.color, "--tint": info.tint } as CSSProperties}
              >
                <span className={styles.tileIcon}>
                  <KindIcon kind={item.kind} />
                </span>
                <div className={styles.cardMetaRow}>
                  <span className={styles.axisTag} data-axis={item.axis}>
                    {info.letter} · {info[locale]}
                  </span>
                  <span>{copy.resources.kinds[item.kind]}{item.meta ? ` · ${item.meta}` : ""}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <div className={styles.tileFooter}>
                  <button type="button" className={styles.outlineButton} onClick={() => setSelected(item)}>
                    {copy.resources.openDetail}
                  </button>
                  {item.download ? (
                    <a href={item.href} download className={styles.textLink}>
                      <Download size={15} aria-hidden="true" />
                      <span>{copy.resources.download}</span>
                    </a>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className={styles.empty}>{copy.noResults}</p>
      )}

      <DetailDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        eyebrow={
          selected && selectedAxis
            ? `${selectedAxis[locale]} · ${copy.resources.kinds[selected.kind]}`
            : null
        }
        title={selected?.title ?? ""}
        closeLabel={copy.close}
        actions={
          selected ? (
            <>
              <button type="button" className={styles.outlineButton} onClick={() => setSelected(null)}>
                {copy.close}
              </button>
              {selected.download ? (
                <a href={selected.href} download className={styles.primaryCta}>
                  <Download size={16} aria-hidden="true" />
                  <span>{copy.resources.download}</span>
                </a>
              ) : selected.external ? (
                <a href={selected.href} target="_blank" rel="noopener noreferrer" className={styles.primaryCta}>
                  <span>{copy.resources.openLink}</span>
                  <ExternalLink size={16} aria-hidden="true" />
                </a>
              ) : (
                <Link href={selected.href} className={styles.primaryCta}>
                  <span>{copy.resources.readArticle}</span>
                </Link>
              )}
            </>
          ) : null
        }
      >
        {selected ? (
          <>
            <p>{selected.summary}</p>
            {selected.detailBody !== selected.summary ? <p>{selected.detailBody}</p> : null}
            {selected.highlights.length ? (
              <ul>
                {selected.highlights.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </DetailDialog>
    </>
  );
}
