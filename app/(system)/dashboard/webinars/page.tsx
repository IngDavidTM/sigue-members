import { memberCopy } from "@/lib/members/copy";
import { getMemberLocale } from "@/lib/members/locale";
import { listMemberWebinars } from "@/lib/members/queries";
import { isSigueAxis } from "@/lib/members/recordings";

import styles from "../members.module.css";
import { WebinarsCatalog } from "./WebinarsCatalog";

export async function generateMetadata() {
  const copy = memberCopy(await getMemberLocale());
  return { title: `${copy.webinars.title} | SIGUE Network` };
}

type Props = { searchParams: Promise<{ eje?: string }> };

export default async function MemberWebinarsPage({ searchParams }: Props) {
  const [{ eje }, locale] = await Promise.all([searchParams, getMemberLocale()]);
  const initialAxis = isSigueAxis(eje) ? eje : "";
  const copy = memberCopy(locale);
  const webinars = await listMemberWebinars(locale);

  return (
    <main className={styles.content}>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>{copy.webinars.eyebrow}</p>
        <h1>{copy.webinars.title}</h1>
        <p>{copy.webinars.intro}</p>
      </section>

      <WebinarsCatalog webinars={webinars} locale={locale} initialAxis={initialAxis} />
    </main>
  );
}
