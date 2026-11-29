import { PROJECT_STATUSES } from "@/lib/members/finance";
import { SIGUE_AXES, type MemberLocale } from "@/lib/members/recordings";
import type { WorkspaceCopy } from "@/lib/members/workspace-copy";
import type { OrganizationProjectRow } from "@/types/supabase";

import { MemberForm } from "../MemberForm";
import styles from "../members.module.css";
import { SelectField, TextField } from "../organizacion/fields";
import { saveProject } from "../workspace-actions";

export function ProjectForm({ project, locale, text, currency }: { project: OrganizationProjectRow | null; locale: MemberLocale; text: WorkspaceCopy; currency: string }) {
  const f = text.projects.fields;
  const axes = SIGUE_AXES.map((axis) => ({ value: axis.id, es: axis.es, en: axis.en }));
  return <MemberForm action={saveProject} submitLabel={text.save} pendingLabel={text.saving}>
    {project ? <input type="hidden" name="id" value={project.id} /> : null}
    <div className={styles.formStack}>
      <h2>{text.projects.sections.basics}</h2>
      <TextField name="name" label={f.name} value={project?.name} required maxLength={160} />
      <TextField name="description" label={f.description} value={project?.description} multiline maxLength={2000} />
      <div className={styles.formGrid}>
        <SelectField name="sigue_axis" label={f.sigue_axis} options={axes} value={project?.sigue_axis} locale={locale} chooseText={text.choose} />
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{f.status}</span>
          <select name="status" defaultValue={project?.status ?? "active"}>
            {PROJECT_STATUSES.map((status) => <option key={status.value} value={status.value}>{status[locale]}</option>)}
          </select>
        </label>
        <TextField name="start_date" label={f.start_date} type="date" value={project?.start_date} />
        <TextField name="end_date" label={f.end_date} type="date" value={project?.end_date} />
      </div>

      <h2>{text.projects.sections.reach}</h2>
      <div className={styles.formGrid}>
        <TextField name="budget" label={`${f.budget} (${currency})`} value={project?.budget} inputMode="decimal" />
        <span />
        <TextField name="beneficiaries_target" label={f.beneficiaries_target} value={project?.beneficiaries_target} inputMode="numeric" />
        <TextField name="beneficiaries_actual" label={f.beneficiaries_actual} value={project?.beneficiaries_actual} inputMode="numeric" />
      </div>

      <h2>{text.projects.sections.indicator}</h2>
      <p className={styles.muted}>{text.projects.indicatorHelp}</p>
      <div className={styles.formGrid}>
        <TextField name="indicator_name" label={f.indicator_name} value={project?.indicator_name} maxLength={160} />
        <TextField name="indicator_unit" label={f.indicator_unit} value={project?.indicator_unit} maxLength={40} />
        <TextField name="indicator_baseline" label={f.indicator_baseline} value={project?.indicator_baseline} inputMode="decimal" />
        <TextField name="indicator_target" label={f.indicator_target} value={project?.indicator_target} inputMode="decimal" />
        <TextField name="indicator_current" label={f.indicator_current} value={project?.indicator_current} inputMode="decimal" />
      </div>
    </div>
  </MemberForm>;
}
