import Link from "next/link";

import { getPublicBlogListing } from "@/lib/content/public-queries";
import { memberCopy } from "@/lib/members/copy";
import { getMemberLocale } from "@/lib/members/locale";
import { listMemberWebinarMaterials } from "@/lib/members/queries";
import { isSigueAxis } from "@/lib/members/recordings";
import { buildMemberResources } from "@/lib/members/resources";

import styles from "../members.module.css";
import { ResourcesCatalog } from "./ResourcesCatalog";

export async function generateMetadata() {
  const copy = memberCopy(await getMemberLocale());
  return { title: `${copy.resources.title} | SIGUE Network` };
}

type Props = { searchParams: Promise<{ eje?: string }> };

export default async function MemberResourcesPage({ searchParams }: Props) {
  const [{ eje }, locale] = await Promise.all([searchParams, getMemberLocale()]);
  const copy = memberCopy(locale);
  const initialAxis = isSigueAxis(eje) ? eje : "";

  const [blogListing, webinarMaterials] = await Promise.all([
    getPublicBlogListing(locale),
    listMemberWebinarMaterials(locale),
  ]);

  const items = buildMemberResources(locale, blogListing.cards, webinarMaterials);

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <div className={styles.pageHeaderRow}>
          <div>
            <p className={styles.eyebrow}>{copy.resources.eyebrow}</p>
            <h1>{copy.resources.title}</h1>
            <p>{copy.resources.intro}</p>
          </div>
          <Link href={`/${locale}/herramientas`} className={styles.outlineButton}>
            {copy.resources.viewPublicLibrary}
          </Link>
        </div>
      </section>

      <ResourcesCatalog items={items} locale={locale} initialAxis={initialAxis} />
    </main>
  );
}
