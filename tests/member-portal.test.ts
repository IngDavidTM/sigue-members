import assert from "node:assert/strict";
import test from "node:test";

import { filterDirectory, organizationInitials, parseDirectorySettings, resolveDirectoryAxis } from "../lib/members/directory";
import { buildMemberResources, filterMemberResources } from "../lib/members/resources";
import type { DirectoryOrganizationRow } from "../types/supabase";

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

test("recursos del portal: unifica plantillas, guías, materiales y filtra sin acentos", () => {
  const items = buildMemberResources("es", [], [
    {
      eventId: "ev-1",
      eventTitle: "Medir el impacto",
      axis: "impactar",
      materials: [{ label: "Matriz práctica", url: "https://example.org/matriz.pdf" }],
    },
  ]);

  assert.ok(items.some((item) => item.kind === "template"));
  assert.ok(items.some((item) => item.kind === "guide"));
  assert.ok(items.some((item) => item.kind === "material" && item.title === "Matriz práctica"));

  const impactTemplates = filterMemberResources(items, { axis: "impactar", kind: "template" });
  assert.ok(impactTemplates.length >= 1);
  assert.ok(impactTemplates.every((item) => item.axis === "impactar" && item.kind === "template"));

  const byAccentInsensitiveQuery = filterMemberResources(items, { query: "poblacion" });
  assert.ok(byAccentInsensitiveQuery.some((item) => item.id === "tool-perfil-de-poblacion"));
});

test("directorio: iniciales, eje resuelto y filtros por texto, eje y país", () => {
  assert.equal(organizationInitials("Red Horizonte"), "RH");
  assert.equal(organizationInitials("SIGUE"), "SI");
  assert.equal(organizationInitials("  Fundación Puentes del Sur "), "FP");

  const orgs: DirectoryOrganizationRow[] = [
    {
      id: "1",
      name: "Red Horizonte",
      entity_type: "ngo",
      country: "Ecuador",
      city: "Quito",
      website: "https://redhorizonte.org",
      social_url: null,
      mission: "Acompañamiento a juventudes",
      causes: ["children"],
      populations: "Jóvenes",
      regions: "Sierra",
      directory_axis: "servir",
      directory_summary: "Acompañamiento comunitario y voluntariado.",
      directory_collaboration: "Intercambiar experiencias sobre indicadores.",
      contact_name: "Belinda",
      contact_email: "contacto@redhorizonte.org",
    },
    {
      id: "2",
      name: "Fundación Puentes",
      entity_type: "foundation",
      country: "Colombia",
      city: "Bogotá",
      website: null,
      social_url: null,
      mission: "Alianzas barriales",
      causes: ["community"],
      populations: null,
      regions: null,
      directory_axis: null,
      directory_summary: null,
      directory_collaboration: null,
      contact_name: null,
      contact_email: null,
    },
  ];

  assert.equal(resolveDirectoryAxis(orgs[0]), "servir");
  assert.equal(resolveDirectoryAxis(orgs[1]), "unir");

  assert.equal(filterDirectory(orgs, { axis: "unir" }).length, 1);
  assert.equal(filterDirectory(orgs, { country: "ecuador" }).length, 1);
  assert.equal(filterDirectory(orgs, { query: "bogota" })[0]?.id, "2");
});

test("preferencias del directorio: valida eje, límites y casillas opt-in", () => {
  const ok = parseDirectorySettings(form({
    directory_visible: "on",
    directory_axis: "impactar",
    directory_summary: "  Resumen breve  ",
    directory_collaboration: "Alianzas",
    directory_show_contact: "on",
  }));
  assert.equal(ok.errors, undefined);
  assert.deepEqual(ok.data, {
    directory_visible: true,
    directory_axis: "impactar",
    directory_summary: "Resumen breve",
    directory_collaboration: "Alianzas",
    directory_show_contact: true,
  });

  const hidden = parseDirectorySettings(form({
    directory_axis: "",
    directory_summary: "",
    directory_collaboration: "",
  }));
  assert.equal(hidden.errors, undefined);
  assert.equal(hidden.data?.directory_visible, false);
  assert.equal(hidden.data?.directory_show_contact, false);
  assert.equal(hidden.data?.directory_axis, null);

  const badAxis = parseDirectorySettings(form({ directory_axis: "inventado" }));
  assert.ok(badAxis.errors?.directory_axis);

  const tooLong = parseDirectorySettings(form({ directory_summary: "a".repeat(401) }));
  assert.ok(tooLong.errors?.directory_summary);
});
