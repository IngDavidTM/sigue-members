import assert from "node:assert/strict";
import test from "node:test";

import {
  answeredCount, computeScores, DIAGNOSTIC_QUESTIONS, missingQuestions, parseAnswers, recommendations,
} from "../lib/members/diagnostic";
import { financeIndicators, indicatorProgress, parseAmount, parseExpense, parseFinanceYear, parseProject, yearSpending } from "../lib/members/finance";
import type { OrganizationFinanceYearRow } from "../types/supabase";

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

const year = (values: Partial<OrganizationFinanceYearRow>): OrganizationFinanceYearRow => ({
  organization_id: "o", year: 2026, budget_total: null, income: {}, expense_programs: null, expense_admin: null,
  expense_fundraising: null, reserves: null, notes: null, created_by: null, created_at: "", updated_at: "", ...values,
});

test("questionnaire has four questions per SIGUE axis with unique ids", () => {
  assert.equal(DIAGNOSTIC_QUESTIONS.length, 20);
  assert.equal(new Set(DIAGNOSTIC_QUESTIONS.map((question) => question.id)).size, 20);
  for (const axis of ["servir", "impactar", "guiar", "unir", "equipar"]) {
    assert.equal(DIAGNOSTIC_QUESTIONS.filter((question) => question.axis === axis).length, 4);
  }
  // Same format the database trigger accepts.
  assert.ok(DIAGNOSTIC_QUESTIONS.every((question) => /^(servir|impactar|guiar|unir|equipar)\.[0-9]{1,2}$/.test(question.id)));
});

test("answers keep only known questions with whole numbers from 1 to 5", () => {
  const answers = parseAnswers(form({ "servir.1": "4", "servir.2": "9", "servir.3": "2.5", "otro.1": "3", "unir.1": "1" }));
  assert.deepEqual(answers, { "servir.1": 4, "unir.1": 1 });
  assert.equal(answeredCount(answers), 2);
  assert.equal(missingQuestions(answers).length, 18);
});

test("scores are the average by axis", () => {
  assert.deepEqual(computeScores({ "servir.1": 4, "servir.2": 2, "unir.1": 5 }), { servir: 3, unir: 5 });
});

test("recommendations start with the weakest axes and add finance alerts", () => {
  const advice = recommendations(
    { scores: { servir: 4, impactar: 1.5, guiar: 4.5, unir: 2.75, equipar: 3.8 } },
    [{ id: "reserveMonths", value: 1, level: "alert" }],
  );
  assert.deepEqual(advice.map((item) => item.id), ["axis-impactar", "axis-unir", "reserves"]);
  assert.equal(advice[0].secondary?.href, "/dashboard/webinars?eje=impactar");
});

test("strong organizations are pointed to the certification", () => {
  const advice = recommendations({ scores: { servir: 4, impactar: 4, guiar: 4, unir: 3.75, equipar: 4.5 } });
  assert.deepEqual(advice.map((item) => item.id), ["certification"]);
});

test("finance indicators follow the usual nonprofit thresholds", () => {
  const summary = year({ budget_total: 100000, income: { individuals: 60000, churches: 40000 }, expense_programs: 60000, expense_admin: 30000, expense_fundraising: 10000, reserves: 20000 });
  const spending = yearSpending(summary, [], 2026);
  assert.equal(spending.total, 100000);
  assert.deepEqual(financeIndicators(summary, spending), [
    { id: "programRatio", value: 60, level: "alert" },
    { id: "reserveMonths", value: 2.4, level: "alert" },
    { id: "topIncome", value: 60, level: "alert" },
    { id: "execution", value: 100, level: "good" },
  ]);
});

test("without a summary, spending comes from the expense log of that year", () => {
  const spending = yearSpending(null, [
    { amount: 300, category: "programs", spent_on: "2026-02-01" },
    { amount: 100, category: "admin", spent_on: "2026-05-01" },
    { amount: 999, category: "programs", spent_on: "2025-12-31" },
  ], 2026);
  assert.equal(spending.source, "log");
  assert.equal(spending.total, 400);
  assert.deepEqual(financeIndicators(null, spending), [{ id: "programRatio", value: 75, level: "good" }]);
});

test("indicator progress goes from baseline to target and stays within 0–100", () => {
  assert.equal(indicatorProgress({ indicator_baseline: 0, indicator_target: 100, indicator_current: 40 }), 40);
  assert.equal(indicatorProgress({ indicator_baseline: 20, indicator_target: 10, indicator_current: 15 }), 50);
  assert.equal(indicatorProgress({ indicator_baseline: null, indicator_target: 10, indicator_current: 30 }), 100);
  assert.equal(indicatorProgress({ indicator_baseline: 0, indicator_target: null, indicator_current: 3 }), null);
});

test("project form validates dates, axis and numbers", () => {
  const base = { name: "Escuela", description: "", sigue_axis: "impactar", status: "active", start_date: "2026-01-01", end_date: "2026-12-31", budget: "12.500,50",
    beneficiaries_target: "1.000", beneficiaries_actual: "", indicator_name: "", indicator_unit: "", indicator_baseline: "", indicator_target: "", indicator_current: "" };
  const ok = parseProject(form(base));
  assert.equal(ok.data?.budget, 12500.5);
  assert.equal(ok.data?.beneficiaries_actual, null);
  assert.equal(ok.data?.beneficiaries_target, 1000);
  const bad = parseProject(form({ ...base, end_date: "2025-01-01", sigue_axis: "otro", beneficiaries_target: "1.5", name: "" }));
  assert.deepEqual(bad.errors, { name: "required", sigue_axis: "invalid", beneficiaries_target: "count", end_date: "dates" });
});

test("amounts accept Spanish and English thousand separators", () => {
  assert.equal(parseAmount("12.500"), 12500);
  assert.equal(parseAmount("12.500,50"), 12500.5);
  assert.equal(parseAmount("12,500.50"), 12500.5);
  assert.equal(parseAmount("12500,5"), 12500.5);
  assert.equal(parseAmount("$ 1 200"), 1200);
  assert.equal(parseAmount(""), null);
  assert.ok(Number.isNaN(parseAmount("12,50,0")));
  assert.ok(Number.isNaN(parseAmount("abc")));
});

test("finance year keeps only income sources with an amount", () => {
  const parsed = parseFinanceYear(form({ budget_total: "50000", income_individuals: "30000", income_churches: "0", income_events: "", expense_programs: "-5", reserves: "", notes: "" }));
  assert.deepEqual(parsed.errors, { expense_programs: "amount" });
  const ok = parseFinanceYear(form({ budget_total: "50000", income_individuals: "30000", income_churches: "0" }));
  assert.deepEqual(ok.data?.income, { individuals: 30000 });
});

test("expenses need a date, a positive amount and a category", () => {
  assert.deepEqual(parseExpense(form({ spent_on: "", amount: "0", category: "", project_id: "x" })).errors,
    { spent_on: "required", amount: "amount", category: "required", project_id: "invalid" });
  assert.deepEqual(parseExpense(form({ spent_on: "2026-03-10", amount: "250.5", category: "programs", project_id: "", description: " Útiles " })).data,
    { spent_on: "2026-03-10", amount: 250.5, category: "programs", project_id: null, description: "Útiles" });
});
