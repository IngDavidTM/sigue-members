import { z } from "zod";

import type {
  ExpenseCategory, OrganizationExpenseFields, OrganizationExpenseRow, OrganizationFinanceYearFields,
  OrganizationFinanceYearRow, OrganizationProjectFields, OrganizationProjectRow, ProjectStatus,
} from "@/types/supabase";

import { INCOME_SOURCES } from "./organization";
import { isSigueAxis, type MemberLocale } from "./recordings";

type Option<T extends string = string> = { value: T; es: string; en: string };

export const PROJECT_STATUSES: Option<ProjectStatus>[] = [
  { value: "idea", es: "Idea", en: "Idea" },
  { value: "active", es: "Activo", en: "Active" },
  { value: "paused", es: "Pausado", en: "Paused" },
  { value: "completed", es: "Terminado", en: "Completed" },
];

export const EXPENSE_CATEGORIES: Option<ExpenseCategory>[] = [
  { value: "programs", es: "Programas", en: "Programs" },
  { value: "admin", es: "Administración", en: "Administration" },
  { value: "fundraising", es: "Recaudación de fondos", en: "Fundraising" },
];

export function label<T extends string>(options: Option<T>[], value: T | null | undefined, locale: MemberLocale) {
  return options.find((item) => item.value === value)?.[locale] ?? null;
}

export function formatMoney(value: number | null | undefined, currency: string, locale: MemberLocale) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat(locale === "es" ? "es-CO" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

export function formatNumber(value: number | null | undefined, locale: MemberLocale) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat(locale === "es" ? "es-CO" : "en-US", { maximumFractionDigits: 2 }).format(value);
}

// Indicators ---------------------------------------------------------------------

export type Level = "good" | "watch" | "alert";
export type Indicator = { id: "programRatio" | "reserveMonths" | "topIncome" | "execution"; value: number; level: Level };

/** Spending by category for one year: the yearly summary wins; otherwise the expense log. */
export function yearSpending(summary: OrganizationFinanceYearRow | null, expenses: Pick<OrganizationExpenseRow, "amount" | "category" | "spent_on">[], year: number) {
  const logged = { programs: 0, admin: 0, fundraising: 0 };
  for (const expense of expenses) {
    if (Number(expense.spent_on.slice(0, 4)) === year) logged[expense.category] += Number(expense.amount);
  }
  const hasSummary = summary && [summary.expense_programs, summary.expense_admin, summary.expense_fundraising].some((value) => value !== null);
  const byCategory = hasSummary
    ? { programs: Number(summary.expense_programs ?? 0), admin: Number(summary.expense_admin ?? 0), fundraising: Number(summary.expense_fundraising ?? 0) }
    : logged;
  const total = byCategory.programs + byCategory.admin + byCategory.fundraising;
  return { byCategory, total, logged, source: hasSummary ? "summary" as const : "log" as const };
}

/**
 * The usual nonprofit indicators:
 * - program ratio: program spending / total (donors usually expect 65 % or more);
 * - reserve months: reserves / average monthly spending (under 3 is an alert);
 * - top income source share (over 50 % is a concentration risk);
 * - budget execution: spent / budgeted.
 * Each one is left out when its data is missing.
 */
export function financeIndicators(summary: OrganizationFinanceYearRow | null, spending: ReturnType<typeof yearSpending>): Indicator[] {
  const result: Indicator[] = [];
  if (spending.total > 0) {
    const ratio = Math.round((spending.byCategory.programs / spending.total) * 100);
    result.push({ id: "programRatio", value: ratio, level: ratio >= 75 ? "good" : ratio >= 65 ? "watch" : "alert" });
  }
  if (summary?.reserves !== null && summary?.reserves !== undefined && spending.total > 0) {
    const months = Math.round((Number(summary.reserves) / (spending.total / 12)) * 10) / 10;
    result.push({ id: "reserveMonths", value: months, level: months >= 6 ? "good" : months >= 3 ? "watch" : "alert" });
  }
  const income = Object.values(summary?.income ?? {}).map(Number).filter((value) => value > 0);
  const incomeTotal = income.reduce((sum, value) => sum + value, 0);
  if (incomeTotal > 0) {
    const top = Math.round((Math.max(...income) / incomeTotal) * 100);
    result.push({ id: "topIncome", value: top, level: top <= 40 ? "good" : top <= 50 ? "watch" : "alert" });
  }
  if (summary?.budget_total && Number(summary.budget_total) > 0 && spending.total > 0) {
    const execution = Math.round((spending.total / Number(summary.budget_total)) * 100);
    result.push({ id: "execution", value: execution, level: execution > 110 ? "alert" : execution >= 80 ? "good" : "watch" });
  }
  return result;
}

export function incomeTotal(summary: OrganizationFinanceYearRow | null) {
  return Object.values(summary?.income ?? {}).reduce((sum, value) => sum + Number(value), 0);
}

/** Progress of a project's main indicator from baseline to target, 0–100, or null without data. */
export function indicatorProgress(project: Pick<OrganizationProjectRow, "indicator_baseline" | "indicator_target" | "indicator_current">) {
  const { indicator_target: target, indicator_current: current } = project;
  if (target === null || current === null) return null;
  const baseline = Number(project.indicator_baseline ?? 0);
  const span = Number(target) - baseline;
  if (span === 0) return Number(current) >= Number(target) ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round(((Number(current) - baseline) / span) * 100)));
}

// Validation ---------------------------------------------------------------------

/**
 * Reads an amount as people type it: "12500", "12500.50", "12500,50",
 * "12.500" or "12.500,50" (Spanish thousands) and "12,500.50" (English).
 */
export function parseAmount(raw: string) {
  const value = raw.replace(/[\s$€]/g, "");
  if (value === "") return null;
  let normalized = value;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(value)) normalized = value.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) normalized = value.replace(/,/g, "");
  else if (/^-?\d+,\d+$/.test(value)) normalized = value.replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : Number.NaN;
}

const text = (max: number) => z.string().trim().max(max, "long").transform((value) => value || null);
const amount = z.string().trim().transform(parseAmount)
  .refine((value) => value === null || (Number.isFinite(value) && value >= 0 && value < 1e12), "amount");
const count = z.string().trim().transform(parseAmount)
  .refine((value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 100_000_000), "count");
const signed = z.string().trim().transform(parseAmount)
  .refine((value) => value === null || (Number.isFinite(value) && Math.abs(value) < 1e12), "amount");
const date = z.string().trim().transform((value) => value || null)
  .refine((value) => value === null || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && value >= "2000-01-01" && value <= "2100-12-31"), "date");

const projectSchema = z.object({
  name: z.string().trim().min(2, "required").max(160, "long"),
  description: text(2000),
  sigue_axis: z.string().transform((value) => value || null).refine((value) => value === null || isSigueAxis(value), "invalid"),
  status: z.enum(["idea", "active", "paused", "completed"], { message: "invalid" }),
  start_date: date,
  end_date: date,
  budget: amount,
  beneficiaries_target: count,
  beneficiaries_actual: count,
  indicator_name: text(160),
  indicator_unit: text(40),
  indicator_baseline: signed,
  indicator_target: signed,
  indicator_current: signed,
}).superRefine((values, context) => {
  if (values.start_date && values.end_date && values.end_date < values.start_date) {
    context.addIssue({ code: "custom", path: ["end_date"], message: "dates" });
  }
});

const financeYearSchema = z.object({
  budget_total: amount,
  income: z.record(z.string(), amount),
  expense_programs: amount,
  expense_admin: amount,
  expense_fundraising: amount,
  reserves: amount,
  notes: text(1000),
});

const expenseSchema = z.object({
  spent_on: date.refine((value) => value !== null, "required"),
  amount: amount.refine((value) => value !== null && value > 0, "amount"),
  category: z.enum(["programs", "admin", "fundraising"], { message: "required" }),
  project_id: z.string().transform((value) => value || null).refine((value) => value === null || z.uuid().safeParse(value).success, "invalid"),
  description: text(300),
});

type Parsed<T> = { data?: T; errors?: Record<string, string> };

function collect<T>(result: z.ZodSafeParseResult<T>): Parsed<T> {
  if (result.success) return { data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return { errors };
}

const read = (formData: FormData, name: string) => String(formData.get(name) ?? "");

export function parseProject(formData: FormData): Parsed<OrganizationProjectFields> {
  const keys = Object.keys(projectSchema.shape) as (keyof OrganizationProjectFields)[];
  return collect(projectSchema.safeParse(Object.fromEntries(keys.map((key) => [key, read(formData, key)])))) as Parsed<OrganizationProjectFields>;
}

export function parseFinanceYear(formData: FormData): Parsed<OrganizationFinanceYearFields> {
  const parsed = collect(financeYearSchema.safeParse({
    budget_total: read(formData, "budget_total"),
    income: Object.fromEntries(INCOME_SOURCES.map((source) => [source.value, read(formData, `income_${source.value}`)])),
    expense_programs: read(formData, "expense_programs"),
    expense_admin: read(formData, "expense_admin"),
    expense_fundraising: read(formData, "expense_fundraising"),
    reserves: read(formData, "reserves"),
    notes: read(formData, "notes"),
  }));
  if (!parsed.data) return parsed as Parsed<OrganizationFinanceYearFields>;
  const income = Object.fromEntries(Object.entries(parsed.data.income).filter((entry): entry is [string, number] => entry[1] !== null && entry[1] > 0));
  return { data: { ...parsed.data, income } };
}

export function parseExpense(formData: FormData): Parsed<OrganizationExpenseFields> {
  return collect(expenseSchema.safeParse({
    spent_on: read(formData, "spent_on"),
    amount: read(formData, "amount"),
    category: read(formData, "category"),
    project_id: read(formData, "project_id"),
    description: read(formData, "description"),
  })) as Parsed<OrganizationExpenseFields>;
}

export function parseYear(value: unknown, fallback: number) {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : fallback;
}
