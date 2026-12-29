import test from "node:test";
import assert from "node:assert/strict";

import { safeAuthCallbackPath, safeNextPath } from "../lib/auth/next-path";
import {
  canAccessAdminConsole,
  hasPermission,
  normalizeRolePermissions,
  slugifyRoleName,
  validateRolePayload,
} from "../lib/auth/permissions";

test("member roles can never grant admin or staff permissions", () => {
  const perms = normalizeRolePermissions("member", [
    "admin.access",
    "users.manage",
    "roles.manage",
    "content.manage",
    "unknown.perm",
  ]);
  assert.deepEqual(perms, ["portal.access"]);
});

test("staff and admin roles normalize permissions, drop unknown keys, and include admin.access + portal.access", () => {
  const staffPerms = normalizeRolePermissions("staff", [
    "content.manage",
    "events.manage",
    "content.manage",
    "fake.permission",
  ]);
  assert.deepEqual(staffPerms, [
    "admin.access",
    "content.manage",
    "events.manage",
    "portal.access",
  ]);

  const adminPerms = normalizeRolePermissions("admin", ["users.manage"]);
  assert.ok(adminPerms.includes("admin.access"));
  assert.ok(adminPerms.includes("users.manage"));
  assert.ok(adminPerms.includes("portal.access"));
});

test("validateRolePayload normalizes Spanish accents into slugs and rejects invalid inputs", () => {
  assert.equal(slugifyRoleName("Coordinación de Eventos & Comunicación"), "coordinacion-de-eventos-comunicacion");

  const valid = validateRolePayload({
    name: "  Coordinación Editorial  ",
    description: "Publica blogs y modera comentarios.",
    category: "staff",
    permissions: ["content.manage", "comments.moderate"],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.name, "Coordinación Editorial");
    assert.equal(valid.data.slug, "coordinacion-editorial");
    assert.deepEqual(valid.data.permissions, [
      "admin.access",
      "content.manage",
      "comments.moderate",
      "portal.access",
    ]);
  }

  const staffWithoutConsole = validateRolePayload({
    name: "Staff vacío",
    category: "staff",
    permissions: ["portal.access"],
  });
  assert.equal(staffWithoutConsole.ok, false);

  const badCategory = validateRolePayload({
    name: "Otro",
    category: "superhero",
    permissions: ["content.manage"],
  });
  assert.equal(badCategory.ok, false);
});

test("canAccessAdminConsole and hasPermission enforce granular checks with legacy fallback", () => {
  const editorialStaff = ["admin.access", "content.manage", "portal.access"];
  assert.equal(canAccessAdminConsole(editorialStaff, "admin"), true);
  assert.equal(hasPermission(editorialStaff, "content.manage", "admin"), true);
  assert.equal(hasPermission(editorialStaff, "users.manage", "admin"), false);
  assert.equal(hasPermission(editorialStaff, "roles.manage", "admin"), false);

  const member = ["portal.access"];
  assert.equal(canAccessAdminConsole(member, "user"), false);
  assert.equal(hasPermission(member, "content.manage", "user"), false);

  // Legacy admin account before RBAC migration backfill
  assert.equal(canAccessAdminConsole([], "admin"), true);
  assert.equal(hasPermission([], "users.manage", "admin"), true);
  assert.equal(canAccessAdminConsole([], "user"), false);
});

test("invitation paths are allowed in safeNextPath and safeAuthCallbackPath without open redirects", () => {
  assert.equal(safeNextPath("/invitacion/abc123token"), "/invitacion/abc123token");
  assert.equal(safeAuthCallbackPath("/invitacion/abc123token"), "/invitacion/abc123token");
  assert.equal(safeNextPath("/invitacion//evil.example"), null);
  assert.equal(safeAuthCallbackPath("https://evil.example/invitacion/abc"), null);
});
