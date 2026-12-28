import Link from "next/link";

import { memberCopy } from "@/lib/members/copy";
import { listMemberDirectory } from "@/lib/members/directory-queries";
import { getMemberLocale } from "@/lib/members/locale";
import { getMyOrganization } from "@/lib/members/organization-queries";
import { isSigueAxis } from "@/lib/members/recordings";

import styles from "../members.module.css";
import { DirectoryCatalog } from "./DirectoryCatalog";

export async function generateMetadata() {
  const copy = memberCopy(await getMemberLocale());
  return { title: `${copy.directory.title} | SIGUE Network` };
}

type Props = { searchParams: Promise<{ eje?: string }> };

export default async function MemberDirectoryPage({ searchParams }: Props) {
  const [{ eje }, locale, directory, mine] = await Promise.all([
    searchParams,
    getMemberLocale(),
    listMemberDirectory(),
    getMyOrganization(),
  ]);
  const copy = memberCopy(locale);
  const initialAxis = isSigueAxis(eje) ? eje : "";
  const org = mine.available ? mine.organization : null;

  const statusNote = !org
    ? null
    : org.status === "approved" && org.directory_visible
      ? copy.directory.yourOrgVisible
      : org.status === "approved"
        ? copy.directory.yourOrgApprovedHidden
        : copy.directory.yourOrgPending;

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <div className={styles.pageHeaderRow}>
          <div>
            <p className={styles.eyebrow}>{copy.directory.eyebrow}</p>
            <h1>{copy.directory.title}</h1>
            <p>{copy.directory.intro}</p>
          </div>
          <Link href={org ? "/dashboard/organizacion#directorio" : "/dashboard/organizacion"} className={styles.outlineButton}>
            {org ? copy.directory.manageVisibility : copy.directory.registerFirst}
          </Link>
        </div>
      </section>

      {statusNote ? <div className={styles.infoBand}>{statusNote}</div> : null}

      {directory.available ? (
        <DirectoryCatalog items={directory.items} locale={locale} initialAxis={initialAxis} />
      ) : (
        <p className={styles.empty}>{copy.directory.pendingMigration}</p>
      )}
    </main>
  );
}
