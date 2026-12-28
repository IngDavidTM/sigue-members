import { libraryTools, otherGuides, type ToolAxis } from "@/app/components/resources/toolsLibrary";
import type { PublicBlogCard } from "@/lib/content/public-queries";
import type { SigueAxis } from "@/types/supabase";

import type { MemberLocale } from "./recordings";

export type ResourceKind = "template" | "guide" | "blog" | "material";

export type MemberResource = {
  id: string;
  kind: ResourceKind;
  axis: SigueAxis;
  topicLabel: string | null;
  title: string;
  summary: string;
  detailBody: string;
  highlights: string[];
  href: string;
  external: boolean;
  download: boolean;
  meta: string | null;
};

export type WebinarMaterialInput = {
  eventId: string;
  eventTitle: string;
  axis: SigueAxis | null;
  materials: ReadonlyArray<{ label: string; url: string }>;
};

const TOOL_AXIS_TO_SIGUE: Record<ToolAxis["slug"], SigueAxis> = {
  servir: "servir",
  impactar: "impactar",
  guiar: "guiar",
  unir: "unir",
  empoderar: "guiar",
  expandir: "equipar",
  posicionamiento: "equipar",
  marketing: "equipar",
};

const TOPIC_LABELS: Record<string, { es: string; en: string }> = {
  empoderar: { es: "Empoderar", en: "Empower" },
  expandir: { es: "Expandir", en: "Expand" },
  posicionamiento: { es: "Posicionamiento", en: "Positioning" },
  marketing: { es: "Marketing", en: "Marketing" },
};

const GUIDE_AXES: SigueAxis[] = ["servir", "impactar", "guiar"];

function inferAxisFromText(input: string): SigueAxis {
  const normalized = normalizeSearchText(input);
  if (normalized.includes("servir") || normalized.includes("serve") || normalized.includes("comunidad") || normalized.includes("fe")) return "servir";
  if (normalized.includes("impact") || normalized.includes("indicador") || normalized.includes("medir") || normalized.includes("resultado")) return "impactar";
  if (normalized.includes("guiar") || normalized.includes("guide") || normalized.includes("lider") || normalized.includes("gobernanza") || normalized.includes("junta") || normalized.includes("equipo")) return "guiar";
  if (normalized.includes("unir") || normalized.includes("alianza") || normalized.includes("red") || normalized.includes("voluntari") || normalized.includes("partner")) return "unir";
  return "equipar";
}

export function normalizeSearchText(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function buildMemberResources(
  locale: MemberLocale,
  blogs: ReadonlyArray<PublicBlogCard> = [],
  webinarMaterials: ReadonlyArray<WebinarMaterialInput> = [],
): MemberResource[] {
  const templates: MemberResource[] = libraryTools.map((tool) => {
    const axis = TOOL_AXIS_TO_SIGUE[tool.axis] ?? "equipar";
    const topic = TOPIC_LABELS[tool.axis]?.[locale] ?? null;
    const durationText = tool.duration?.[locale] ?? null;
    return {
      id: `tool-${tool.id}`,
      kind: "template",
      axis,
      topicLabel: topic,
      title: tool.title[locale],
      summary: tool.description[locale],
      detailBody: tool.seoDescription[locale],
      highlights: [
        ...(durationText ? [locale === "es" ? `Tiempo estimado: ${durationText}.` : `Estimated time: ${durationText}.`] : []),
        locale === "es" ? "Formato editable DOCX listo para trabajar con tu equipo." : "Editable DOCX template ready for your team meeting.",
        topic
          ? (locale === "es" ? `Enfoque temático: ${topic}.` : `Topic focus: ${topic}.`)
          : (locale === "es" ? `Parte de la biblioteca de herramientas SIGUE (${tool.month.es}).` : `Part of the SIGUE tools library (${tool.month.en}).`),
      ],
      href: tool.file,
      external: false,
      download: true,
      meta: durationText ? `${tool.month[locale]} · ${durationText}` : tool.month[locale],
    };
  });

  const guides: MemberResource[] = otherGuides.map((guide, index) => ({
    id: `guide-${index + 1}`,
    kind: "guide",
    axis: GUIDE_AXES[index] ?? "guiar",
    topicLabel: guide.type,
    title: guide[locale],
    summary: locale === "es"
      ? `Documento de referencia (${guide.type}) para descargar y revisar en equipo.`
      : `Reference guide (${guide.type}) ready to download and review with your team.`,
    detailBody: locale === "es"
      ? "Material descargable de SIGUE Network pensado para orientar conversaciones de diagnóstico, estrategia y buenas prácticas organizacionales."
      : "Downloadable SIGUE Network reference material designed to guide assessment, strategy and governance conversations.",
    highlights: [
      locale === "es" ? `Formato: ${guide.type}.` : `Format: ${guide.type}.`,
      locale === "es" ? "Uso libre dentro de tu organización." : "Free to use across your organization.",
    ],
    href: guide.href,
    external: false,
    download: true,
    meta: guide.type,
  }));

  const articles: MemberResource[] = blogs.slice(0, 18).map((card) => {
    const axis = inferAxisFromText(`${card.series?.name ?? ""} ${card.translation.title} ${card.translation.excerpt ?? ""}`);
    const mins = card.post.reading_time_minutes;
    return {
      id: `blog-${card.post.id}`,
      kind: "blog",
      axis,
      topicLabel: card.series?.name ?? null,
      title: card.translation.title,
      summary: card.translation.excerpt || (locale === "es" ? "Artículo del blog de SIGUE Network." : "Article from the SIGUE Network blog."),
      detailBody: card.translation.excerpt || (locale === "es" ? "Lectura recomendada para llevar a la próxima conversación de equipo." : "Recommended reading for your next team conversation."),
      highlights: [
        ...(card.series?.name ? [locale === "es" ? `Serie: ${card.series.name}.` : `Series: ${card.series.name}.`] : []),
        ...(mins ? [locale === "es" ? `Lectura aproximada: ${mins} min.` : `Approx. reading time: ${mins} min.`] : []),
      ],
      href: `/${locale}/blog/${card.translation.slug}`,
      external: false,
      download: false,
      meta: mins ? `${mins} min` : null,
    };
  });

  const materials: MemberResource[] = [];
  for (const webinar of webinarMaterials) {
    for (let i = 0; i < webinar.materials.length; i += 1) {
      const mat = webinar.materials[i];
      materials.push({
        id: `material-${webinar.eventId}-${i}`,
        kind: "material",
        axis: webinar.axis ?? "equipar",
        topicLabel: null,
        title: mat.label,
        summary: locale === "es"
          ? `Material de apoyo del webinar «${webinar.eventTitle}».`
          : `Supporting material from the webinar “${webinar.eventTitle}”.`,
        detailBody: locale === "es"
          ? `Recurso compartido en la sesión «${webinar.eventTitle}». Puedes abrir el enlace directamente o consultar la ficha completa del webinar.`
          : `Resource shared during “${webinar.eventTitle}”. Open the link directly or revisit the full webinar recording.`,
        highlights: [
          locale === "es" ? `Webinar asociado: ${webinar.eventTitle}.` : `Related webinar: ${webinar.eventTitle}.`,
        ],
        href: mat.url,
        external: true,
        download: false,
        meta: locale === "es" ? "Webinar" : "Webinar",
      });
    }
  }

  return [...templates, ...guides, ...materials, ...articles];
}

export function filterMemberResources(
  items: ReadonlyArray<MemberResource>,
  options: { query?: string; axis?: SigueAxis | ""; kind?: ResourceKind | "" },
) {
  const query = options.query ? normalizeSearchText(options.query) : "";
  return items.filter((item) => {
    if (options.axis && item.axis !== options.axis) return false;
    if (options.kind && item.kind !== options.kind) return false;
    if (!query) return true;
    const haystack = normalizeSearchText(`${item.title} ${item.summary} ${item.topicLabel ?? ""} ${item.meta ?? ""}`);
    return haystack.includes(query);
  });
}
