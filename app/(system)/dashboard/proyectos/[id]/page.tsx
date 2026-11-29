import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { getMemberLocale } from "@/lib/members/locale";
import { canEdit } from "@/lib/members/organization";
import { workspaceCopy } from "@/lib/members/workspace-copy";
import { getProject, getWorkspace, whenAvailable } from "@/lib/members/workspace-queries";

import styles from "../../members.module.css";
import { deleteProject } from "../../workspace-actions";
import { ProjectForm } from "../ProjectForm";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata() {
  return { title: `${workspaceCopy(await getMemberLocale()).projects.editTitle} | SIGUE Network` };
}

export default async function EditProjectPage({ params }: Props) {
  const [{ id }, locale, workspace] = await Promise.all([params, getMemberLocale(), getWorkspace()]);
  if (!z.uuid().safeParse(id).success) notFound();
  if (workspace.state !== "ready" || !canEdit(workspace.role)) redirect("/dashboard/proyectos");
  const project = await whenAvailable(() => getProject(workspace.organization.id, id));
  if (!project) notFound();
  const text = workspaceCopy(locale);
  return <main className={styles.content}>
    <Link href="/dashboard/proyectos" className={styles.textLink}>← {text.projects.title}</Link>
    <section className={styles.hero}><h1>{text.projects.editTitle}</h1><p>{project.name}</p></section>
    <section className={styles.panel}>
      <ProjectForm project={project} locale={locale} text={text} currency={workspace.organization.budget_currency} />
    </section>
    <form action={deleteProject} className={styles.dangerZone}>
      <input type="hidden" name="id" value={project.id} />
      <p className={styles.muted}>{text.projects.confirmDelete}</p>
      <button type="submit" className={styles.secondaryButton}>{text.delete}</button>
    </form>
  </main>;
}
