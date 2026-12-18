import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness } from "./helpers/presentation-mock.mjs";
import { DEFAULT_DAILY, DAILY_KEY } from "../dist/shared/daily.js";
import { grantState, revokeAccess } from "../dist/shared/optional-access.js";
import { TEAMS_ORIGIN_PATTERNS } from "../dist/shared/teams.js";
import { MEET_ORIGIN_PATTERN } from "../dist/shared/meeting-signal.js";
import { ZOOM_ORIGIN_PATTERN } from "../dist/shared/zoom.js";

const whatsapp = "https://web.whatsapp.com/*";
function permissions(h, hosts) {
  const origins = new Set(hosts), named = new Set(["idle", "storage", "tabs"]);
  Object.assign(h.chrome.permissions, {
    async getAll() { return { origins: [...origins], permissions: [...named] }; },
    async contains(value) { return (value.origins ?? []).every(key => origins.has(key)) &&
      (value.permissions ?? []).every(key => named.has(key)); },
    async remove(value) {
      value.origins.forEach(key => origins.delete(key)); value.permissions.forEach(key => named.delete(key));
      h.events.permissions?.(value); return true;
    },
  });
  return { origins, named };
}

test("actual partial grants can be revoked without touching unrelated or required grants", async () => {
  const h = presentationHarness(), narrowed = "https://us02.zoom.us/*", unrelated = "https://zoom.us.example.org/*";
  const { origins, named } = permissions(h, [whatsapp, narrowed, unrelated, TEAMS_ORIGIN_PATTERNS[0]]);
  const grants = await h.chrome.permissions.getAll();
  assert.equal(grantState("teams", grants), "partial");
  assert.equal(grantState("zoom", grants), "partial");
  await revokeAccess(["zoom"]);
  assert.deepEqual([...origins], [whatsapp, unrelated, TEAMS_ORIGIN_PATTERNS[0]]);
  assert.ok(named.has("idle"));
  h.chrome.permissions.remove = async () => false;
  await assert.rejects(revokeAccess(["teams"]), /geri alınamadı/);
  await revokeAccess(["meet"]); // Already absent.
});

test("revoking only Meet and resetting preferences preserve the current lock and PIN", async () => {
  const h = presentationHarness();
  const { origins, named } = permissions(h, [whatsapp, MEET_ORIGIN_PATTERN, ZOOM_ORIGIN_PATTERN, ...TEAMS_ORIGIN_PATTERNS]);
  await import("../dist/background/service-worker.js?reset-preferences");
  const send = (message, sender) => new Promise(resolve => h.events.message(message, sender, resolve));
  const popup = { id: "extension", url: h.chrome.runtime.getURL("popup/popup.html") };
  const url = h.chrome.runtime.getURL("setup/setup.html#preferences");
  const setup = { id: "extension", url, tab: { id: 42, url }, frameId: 0 };
  const locked = (await send({ kind: "SET_PROTECTION_MODE", mode: "locked" }, popup)).state;
  assert.equal(locked.mode, "locked");
  const pin = { sentinel: "kept" };
  h.local["perde.localPin"] = pin;
  h.local.perdeRevealHover = true;
  h.local[DAILY_KEY] = { ...structuredClone(DEFAULT_DAILY), profile: "intensive", masks: { ...DEFAULT_DAILY.masks, media: true } };
  for (const platform of ["meet", "teams", "zoom"]) {
    h.local["perde.integrations." + platform + ".enabled"] = true;
    h.local["perde.integrations." + platform + ".lockOnJoin"] = true;
  }
  const request = { kind: "RESET_PREFERENCES" };
  for (const sender of [popup, { ...setup, frameId: 1 }, { ...setup, url: whatsapp },
    { ...setup, documentLifecycle: "prerender" }, { ...setup, id: "other" }])
    assert.equal((await send(request, sender)).ok, false);
  assert.equal(h.local[DAILY_KEY].profile, "intensive");
  await revokeAccess(["meet"]);
  // Let the same permission-removal listener used by Chrome finish its cleanup.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await send({ kind: "GET_MEET_INTEGRATION" }, popup)).meet.enabled, false);
  assert.equal((await send({ kind: "GET_ZOOM_INTEGRATION" }, popup)).zoom.enabled, true);
  assert.equal(h.local["perde.integrations.meet.lockOnJoin"], true);
  assert.deepEqual(h.local["perde.protectionState"], locked);

  h.local.perdeIdleSettings = { enabled: true, minutes: 15 };
  const remove = h.chrome.permissions.remove;
  h.chrome.permissions.remove = async () => false;
  const partial = await send(request, setup);
  assert.equal(partial.ok, false);
  assert.match(partial.error, /İsteğe bağlı izinler/);
  assert.ok(origins.has(ZOOM_ORIGIN_PATTERN));
  h.chrome.permissions.remove = remove;
  const reply = await send(request, setup);
  assert.deepEqual(reply, { ok: true, resetUnverifiedTabs: 2 });
  assert.deepEqual([...origins], [whatsapp]);
  assert.deepEqual([...named], ["storage", "tabs"]);
  for (const platform of ["meet", "teams", "zoom"]) {
    assert.equal(h.local["perde.integrations." + platform + ".enabled"], false);
    assert.equal(h.local["perde.integrations." + platform + ".lockOnJoin"], false);
  }
  assert.equal(h.local.perdeRevealHover, false);
  assert.deepEqual(h.local.perdeIdleSettings, { enabled: false, minutes: 5 });
  assert.equal(h.local[DAILY_KEY].profile, "off");
  assert.deepEqual(h.local[DAILY_KEY].masks, DEFAULT_DAILY.masks);
  assert.deepEqual(h.local["perde.protectionState"], locked);
  assert.equal(h.local["perde.localPin"], pin);
});
