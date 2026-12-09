import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { stripTypeScriptTypes } from "node:module";
import { getBookingPublicLinks } from "../src/lib/booking-public-links.ts";
import { getTeamPortalLinks } from "../src/lib/team-portal-links.ts";

test("same friendly shop slug on the two public routes without credentials", () => {
  assert.equal(getBookingPublicLinks("lava-jato-itapeva").shareUrl, "https://lavaflow.dev/agenda/lava-jato-itapeva");
  assert.equal(getTeamPortalLinks("lava-jato-itapeva").shareUrl, "https://lavaflow.dev/equipe/lava-jato-itapeva");
  assert.equal(getBookingPublicLinks("x?token=secret"), null);
  assert.equal(getTeamPortalLinks("x?pin=1234"), null);
});

test("manifest preserves the installed ID, scope and standalone display", () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(m.id, m.start_url);
  assert.equal(m.scope, "/");
  assert.equal(m.display, "standalone");
  for (const i of m.icons) assert.ok(readFileSync("public" + i.src).length > 0);
});

function swHarness(readyState) {
  const events = new Map();
  const calls = [];
  const win = {
    location: { hostname: "lavaflow.dev", search: "", reload: () => calls.push("reload") },
    addEventListener: (type, cb) => events.set(type, cb),
  };
  win.self = win.top = win;
  const serviceWorker = {
    controller: null,
    register: async (path, opts) => { calls.push([path, opts.scope]); return { update: async () => {} }; },
    addEventListener: (type, cb) => events.set(type, cb),
  };
  const script = stripTypeScriptTypes(readFileSync("src/pwa/register-sw.ts", "utf8"))
    .replace("import.meta.env.PROD", "true").replace("export function", "function");
  const register = runInNewContext(script + "\nregisterServiceWorker", {
    window: win, navigator: { serviceWorker }, document: { readyState, addEventListener: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {} },
  });
  return { register, calls, events, serviceWorker };
}

test("late app hydration registers service worker immediately, only once", () => {
  const h = swHarness("complete");
  h.register();
  h.register();
  assert.deepEqual(h.calls, [["/sw.js", "/"]]);
  h.serviceWorker.controller = {};
  h.events.get("controllerchange")();
  assert.deepEqual(h.calls, [["/sw.js", "/"]]);
});

test("early hydration waits for load without double registration", () => {
  const h = swHarness("interactive");
  h.register();
  assert.equal(h.calls.length, 0);
  h.events.get("load")();
  assert.deepEqual(h.calls, [["/sw.js", "/"]]);
});
