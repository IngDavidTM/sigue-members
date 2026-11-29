import type { OrganizationDiagnosticRow, SigueAxis } from "@/types/supabase";

import type { Indicator } from "./finance";
import { SIGUE_AXES, type MemberLocale } from "./recordings";

/**
 * SIGUE diagnostic, question set v1 (proposal, 2026-11-29).
 *
 * Four statements per axis of the SIGUE method, each rated from 1 (does not
 * exist) to 5 (consolidated and improving). Written from what the site says
 * about each axis and from common nonprofit capacity assessments; the SIGUE
 * team (Consulting / Tracks) should review the wording before it becomes
 * official. Changing a question's meaning means a new version id.
 */
export const DIAGNOSTIC_VERSION = "v1";

type Text = { es: string; en: string };
export type DiagnosticQuestion = { id: string; axis: SigueAxis; text: Text };

const q = (axis: SigueAxis, n: number, es: string, en: string): DiagnosticQuestion => ({ id: `${axis}.${n}`, axis, text: { es, en } });

export const AXIS_INTRO: Record<SigueAxis, Text> = {
  servir: { es: "Las personas en el centro: conocer y atender de forma integral a quienes servimos.", en: "People at the center: knowing and caring for the whole person we serve." },
  impactar: { es: "Transformación visible y medible en personas, familias y comunidades.", en: "Visible, measurable transformation in people, families and communities." },
  guiar: { es: "Liderazgo, gobierno y equipos que crecen desde el ser.", en: "Leadership, governance and teams that grow from within." },
  unir: { es: "Alianzas que conectan personas, organizaciones y recursos.", en: "Partnerships that connect people, organizations and resources." },
  equipar: { es: "Bases financieras y operativas para crecer de forma sostenible.", en: "Financial and operational foundations to grow sustainably." },
};

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  q("servir", 1, "Conocemos con datos las necesidades de las personas y comunidades que servimos (diagnóstico, encuestas o visitas).", "We know the needs of the people and communities we serve from data (assessments, surveys or visits)."),
  q("servir", 2, "Las personas que servimos participan en el diseño y la mejora de nuestros programas.", "The people we serve take part in designing and improving our programs."),
  q("servir", 3, "Atendemos a la persona de forma integral (física, emocional y espiritual), no solo una necesidad puntual.", "We care for the whole person (physical, emotional and spiritual), not only one need."),
  q("servir", 4, "Tenemos una forma de recibir quejas y sugerencias, y la usamos para cambiar lo que hacemos.", "We have a way to receive complaints and suggestions, and we use it to change what we do."),

  q("impactar", 1, "Tenemos clara nuestra teoría de cambio: qué cambia en las personas gracias a nuestro trabajo.", "Our theory of change is clear: what changes in people because of our work."),
  q("impactar", 2, "Medimos resultados con indicadores y metas, no solo actividades realizadas.", "We measure results with indicators and targets, not only activities carried out."),
  q("impactar", 3, "Recogemos datos de avance de forma periódica y los usamos para tomar decisiones.", "We collect progress data regularly and use it to make decisions."),
  q("impactar", 4, "Comunicamos nuestros resultados con evidencia (informes, datos e historias verificables).", "We communicate our results with evidence (reports, data and verifiable stories)."),

  q("guiar", 1, "Tenemos un plan estratégico escrito y vigente que el equipo conoce.", "We have a current written strategic plan that the team knows."),
  q("guiar", 2, "Una junta o instancia de gobierno se reúne con regularidad, supervisa y pide cuentas.", "A board or governing body meets regularly, oversees and holds us accountable."),
  q("guiar", 3, "Formamos y acompañamos a líderes y equipo (capacitación, mentoría, cuidado personal y espiritual).", "We train and walk alongside leaders and staff (training, mentoring, personal and spiritual care)."),
  q("guiar", 4, "La organización no depende de una sola persona: hay roles definidos y un plan de sucesión.", "The organization does not depend on one person: roles are defined and there is a succession plan."),

  q("unir", 1, "Tenemos alianzas formales (acuerdos) con otras organizaciones, iglesias, empresas o gobierno.", "We have formal partnerships (agreements) with other organizations, churches, companies or government."),
  q("unir", 2, "Trabajamos en red con otras organizaciones de nuestro territorio en proyectos conjuntos.", "We work in networks with other organizations in our area on joint projects."),
  q("unir", 3, "Tenemos voluntarios y donantes que participan activamente, no solo dan.", "We have volunteers and donors who take an active part, not only give."),
  q("unir", 4, "Compartimos recursos, conocimientos o espacios con otras organizaciones.", "We share resources, knowledge or spaces with other organizations."),

  q("equipar", 1, "Nuestros ingresos vienen de varias fuentes y ninguna supera la mitad del total.", "Our income comes from several sources and none is more than half of the total."),
  q("equipar", 2, "Tenemos presupuesto anual, estados financieros y control de gastos al día.", "We keep an annual budget, financial statements and expense control up to date."),
  q("equipar", 3, "Tenemos procesos y herramientas documentados (manuales, sistemas) para operar y crecer.", "We have documented processes and tools (manuals, systems) to operate and grow."),
  q("equipar", 4, "Tenemos un plan para ampliar o replicar nuestro programa principal y los recursos para hacerlo.", "We have a plan, and the resources, to expand or replicate our main program."),
];

export const SCALE: { value: number; text: Text }[] = [
  { value: 1, text: { es: "No existe", en: "Does not exist" } },
  { value: 2, text: { es: "Inicial o informal", en: "Early or informal" } },
  { value: 3, text: { es: "En desarrollo", en: "In progress" } },
  { value: 4, text: { es: "Establecido", en: "Established" } },
  { value: 5, text: { es: "Consolidado y en mejora", en: "Consolidated and improving" } },
];

export type ScoreLevel = "initial" | "developing" | "consolidating" | "strong";

export const LEVELS: Record<ScoreLevel, Text> = {
  initial: { es: "Inicial", en: "Initial" },
  developing: { es: "En desarrollo", en: "Developing" },
  consolidating: { es: "Consolidándose", en: "Consolidating" },
  strong: { es: "Fuerte", en: "Strong" },
};

export function scoreLevel(score: number): ScoreLevel {
  if (score < 2) return "initial";
  if (score < 3) return "developing";
  if (score < 4) return "consolidating";
  return "strong";
}

/** Scores from the database, in axis order, with missing axes as null. */
export function axisScores(diagnostic: Pick<OrganizationDiagnosticRow, "scores"> | null) {
  return SIGUE_AXES.map((axis) => ({ axis: axis.id, score: diagnostic?.scores?.[axis.id] ?? null }));
}

/** Same as the database: average by axis. Used to preview while answering. */
export function computeScores(answers: Record<string, number>) {
  const sums = new Map<SigueAxis, { total: number; count: number }>();
  for (const question of DIAGNOSTIC_QUESTIONS) {
    const value = answers[question.id];
    if (!value) continue;
    const current = sums.get(question.axis) ?? { total: 0, count: 0 };
    sums.set(question.axis, { total: current.total + value, count: current.count + 1 });
  }
  return Object.fromEntries([...sums].map(([axis, { total, count }]) => [axis, Math.round((total / count) * 100) / 100])) as Partial<Record<SigueAxis, number>>;
}

export function answeredCount(answers: Record<string, number>) {
  return DIAGNOSTIC_QUESTIONS.filter((question) => answers[question.id]).length;
}

/** Reads the questionnaire form: only known questions, whole numbers 1–5. */
export function parseAnswers(formData: FormData) {
  const answers: Record<string, number> = {};
  for (const question of DIAGNOSTIC_QUESTIONS) {
    const value = Number(formData.get(question.id));
    if (Number.isInteger(value) && value >= 1 && value <= 5) answers[question.id] = value;
  }
  return answers;
}

export function missingQuestions(answers: Record<string, number>) {
  return DIAGNOSTIC_QUESTIONS.filter((question) => !answers[question.id]).map((question) => question.id);
}

// Recommendations ------------------------------------------------------------------

export type Recommendation = {
  id: string;
  axis: SigueAxis | null;
  title: Text;
  body: Text;
  /** SIGUE program or member resource that helps. */
  link: { href: string; label: Text };
  /** Recorded webinars on the same axis. */
  secondary?: { href: string; label: Text };
};

const PROGRAMS = {
  consulting: { href: "/sigue-consulting", label: { es: "SIGUE Consulting", en: "SIGUE Consulting" } },
  academy: { href: "/sigue-academy", label: { es: "SIGUE Academy", en: "SIGUE Academy" } },
  tracks: { href: "/sigue-tracks", label: { es: "Certificación SIGUE (Tracks)", en: "SIGUE Certification (Tracks)" } },
  events: { href: "/eventos", label: { es: "Próximos eventos de la red", en: "Upcoming network events" } },
};

const webinars = (axis: SigueAxis) => ({ href: `/dashboard/webinars?eje=${axis}`, label: { es: "Webinars de este eje", en: "Webinars on this axis" } });

const AXIS_ADVICE: Record<SigueAxis, Omit<Recommendation, "id" | "axis">> = {
  servir: {
    title: { es: "Escuchar mejor a quienes sirves", en: "Listen better to the people you serve" },
    body: { es: "Haz un diagnóstico participativo corto (encuesta o grupo focal) con tus beneficiarios y crea un canal sencillo de sugerencias. Usa lo que digan para ajustar un programa este año.", en: "Run a short participatory assessment (survey or focus group) with the people you serve and open a simple feedback channel. Use what they say to adjust one program this year." },
    link: PROGRAMS.consulting,
  },
  impactar: {
    title: { es: "Medir resultados, no solo actividades", en: "Measure results, not only activities" },
    body: { es: "Escribe tu teoría de cambio y elige 1 o 2 indicadores de resultado por proyecto, con línea base y meta. Regístralos en la pestaña Proyectos para ver el avance.", en: "Write down your theory of change and choose 1 or 2 outcome indicators per project, with a baseline and a target. Track them in the Projects tab." },
    link: PROGRAMS.tracks,
  },
  guiar: {
    title: { es: "Fortalecer liderazgo y gobierno", en: "Strengthen leadership and governance" },
    body: { es: "Formaliza la junta (reuniones y actas), actualiza el plan estratégico y define quién reemplaza a quién en los roles clave. Invierte en la formación del equipo.", en: "Formalize the board (meetings and minutes), update the strategic plan and define who steps in for key roles. Invest in training your team." },
    link: PROGRAMS.academy,
  },
  unir: {
    title: { es: "Sumar aliados", en: "Build partnerships" },
    body: { es: "Haz un mapa de actores de tu territorio (iglesias, empresas, gobierno, otras ONG) y propón un acuerdo concreto a uno o dos. La red SIGUE es un buen punto de partida.", en: "Map the actors in your area (churches, companies, government, other nonprofits) and propose a concrete agreement to one or two. The SIGUE network is a good place to start." },
    link: PROGRAMS.events,
  },
  equipar: {
    title: { es: "Bases para crecer sostenible", en: "Foundations for sustainable growth" },
    body: { es: "Ordena presupuesto y estados financieros, documenta tus procesos clave y busca una segunda o tercera fuente de ingresos. Es lo que piden los financiadores.", en: "Put your budget and financial statements in order, document key processes and find a second or third income source. It is what funders ask for." },
    link: PROGRAMS.consulting,
  },
};

/**
 * Two or three next steps: the weakest axes first (below 3.5), then what the
 * financial indicators flag. Strong organizations get the certification.
 */
export function recommendations(diagnostic: Pick<OrganizationDiagnosticRow, "scores"> | null, indicators: Indicator[] = []): Recommendation[] {
  const result: Recommendation[] = [];
  const weakest = axisScores(diagnostic)
    .filter((item): item is { axis: SigueAxis; score: number } => item.score !== null && item.score < 3.5)
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);
  for (const { axis } of weakest) {
    result.push({ id: `axis-${axis}`, axis, ...AXIS_ADVICE[axis], secondary: webinars(axis) });
  }
  const flagged = (id: Indicator["id"]) => indicators.some((item) => item.id === id && item.level === "alert");
  if (flagged("reserveMonths")) {
    result.push({ id: "reserves", axis: "equipar", title: { es: "Construir una reserva", en: "Build a reserve" }, body: { es: "Tienes menos de 3 meses de gastos en reserva. Apunta a separar un pequeño porcentaje de cada ingreso hasta cubrir 3 a 6 meses.", en: "You have less than 3 months of spending in reserve. Set aside a small share of every income until you cover 3 to 6 months." }, link: PROGRAMS.consulting });
  }
  if (flagged("topIncome")) {
    result.push({ id: "income", axis: "equipar", title: { es: "Diversificar ingresos", en: "Diversify income" }, body: { es: "Más de la mitad de tus ingresos viene de una sola fuente. Perderla pondría en riesgo los programas.", en: "More than half of your income comes from a single source. Losing it would put programs at risk." }, link: PROGRAMS.consulting });
  }
  if (flagged("programRatio")) {
    result.push({ id: "programs", axis: "equipar", title: { es: "Más gasto en programas", en: "More spending on programs" }, body: { es: "Menos del 65 % del gasto va a programas, por debajo de lo que esperan muchos donantes. Revisa costos fijos o cómo asignas gastos compartidos.", en: "Less than 65 % of spending goes to programs, below what many donors expect. Review fixed costs or how shared costs are allocated." }, link: PROGRAMS.consulting });
  }
  // Keep the list short: the two weakest axes and at most two finance items.
  const trimmed = [...result.filter((item) => item.id.startsWith("axis-")), ...result.filter((item) => !item.id.startsWith("axis-")).slice(0, 2)];
  if (!weakest.length && diagnostic && axisScores(diagnostic).every((item) => item.score !== null)) {
    trimmed.push({ id: "certification", axis: null, title: { es: "Listos para certificarse", en: "Ready for certification" }, body: { es: "Tus ejes están en buen nivel. La Certificación SIGUE te ayuda a demostrarlo ante financiadores.", en: "Your axes are in good shape. The SIGUE Certification helps you show it to funders." }, link: PROGRAMS.tracks });
  }
  return trimmed;
}

export function text(value: Text, locale: MemberLocale) {
  return value[locale];
}
