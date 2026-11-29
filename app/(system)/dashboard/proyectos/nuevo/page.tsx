import Link from "next/link";
import { redirect } from "next/navigation";

import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getWorkspace } from "@/lib/members/workspace-queries";

import styles from "../../members.module.css";
import { ProjectForm } from "../ProjectForm";

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).projects.newTitle} | SIGUE Network` };
}

export default async function NewProjectPage() {
  const [locale, workspace] = await Promise.all([getMemberLocale(), getWorkspace()]);
  if (workspace.state !== "ready" || !canEdit(workspace.role)) redirect("/dashboard/proyectos");
  const text = workspaceCopy(locale);
  return <main className={styles.content}>
    <Link href="/dashboard/proyectos" className={styles.textLink}>← {text.projects.title}</Link>
    <section className={styles.hero}><h1>{text.projects.newTitle}</h1></section>
    <section className={styles.panel}>
      <ProjectForm project={null} locale={locale} text={text} currency={workspace.organization.budget_currency} />
    </section>
  </main>;
}
