import { z } from "zod";

import type { DirectoryOrganizationRow, SigueAxis } from "@/types/supabase";

import { normalizeSearchText } from "./resources";
import { SIGUE_AXES } from "./recordings";

const AXIS_VALUES = SIGUE_AXES.map((item) => item.id) as [SigueAxis, ...SigueAxis[]];

export const directorySettingsSchema = z.object({
  directory_visible: z.boolean(),
  directory_axis: z.string().trim().transform((value) => (value ? value : null))
    .refine((value): value is SigueAxis | null => value === null || (AXIS_VALUES as string[]).includes(value), "invalid"),
  directory_summary: z.string().trim().max(400, "long").transform((value) => value || null),
  directory_collaboration: z.string().trim().max(400, "long").transform((value) => value || null),
  directory_show_contact: z.boolean(),
});

export type DirectorySettingsData = z.infer<typeof directorySettingsSchema>;

export function parseDirectorySettings(formData: FormData): { data?: DirectorySettingsData; errors?: Record<string, string> } {
  const parsed = directorySettingsSchema.safeParse({
    directory_visible: formData.get("directory_visible") === "on",
    directory_axis: String(formData.get("directory_axis") ?? ""),
    directory_summary: String(formData.get("directory_summary") ?? ""),
    directory_collaboration: String(formData.get("directory_collaboration") ?? ""),
    directory_show_contact: formData.get("directory_show_contact") === "on",
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= issue.message;
    }
    return { errors };
  }
  return { data: parsed.data };
}

/** Two-letter monogram for an organization card avatar (e.g. "Red Horizonte" -> "RH"). */
export function organizationInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "SN";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ""}${words[1][0] ?? ""}`.toUpperCase();
}

/** Map an organization's causes to a fallback SIGUE axis if it didn't pick one explicitly. */
export function resolveDirectoryAxis(org: Pick<DirectoryOrganizationRow, "directory_axis" | "causes">): SigueAxis {
  if (org.directory_axis) return org.directory_axis;
  const causes = org.causes ?? [];
  if (causes.includes("community") || causes.includes("migration")) return "unir";
  if (causes.includes("education") || causes.includes("faith")) return "guiar";
  if (causes.includes("livelihoods") || causes.includes("environment")) return "equipar";
  if (causes.includes("health") || causes.includes("poverty")) return "impactar";
  return "servir";
}

export function filterDirectory(
  items: ReadonlyArray<DirectoryOrganizationRow>,
  options: { query?: string; axis?: SigueAxis | ""; country?: string },
) {
  const query = options.query ? normalizeSearchText(options.query) : "";
  const country = options.country ? normalizeSearchText(options.country) : "";
  return items.filter((item) => {
    const axis = resolveDirectoryAxis(item);
    if (options.axis && axis !== options.axis) return false;
    if (country && normalizeSearchText(item.country ?? "") !== country) return false;
    if (!query) return true;
    const haystack = normalizeSearchText([
      item.name,
      item.country,
      item.city,
      item.directory_summary,
      item.directory_collaboration,
      item.mission,
      item.populations,
      item.regions,
      ...(item.causes ?? []),
    ].filter(Boolean).join(" "));
    return haystack.includes(query);
  });
}
