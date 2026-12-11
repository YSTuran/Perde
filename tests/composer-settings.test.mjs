import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus, setDailySettings } from "../dist/background/daily.js";

test("v4 upgrades once, preserves all old choices and never enables draft masking implicitly", async () => {
  const masks = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false, messageText: true, media: true };
  for (const profile of ["off", "shared", "custom"]) {
    const local = { [DAILY_KEY]: { schemaVersion: 4, revision: 21, profile, masks, draft: "private" } };
    let writes = 0;
    globalThis.chrome = { storage: { local: {
      async get() { return structuredClone(local); },
      async set(value) { writes++; Object.assign(local, value); },
    } } };
    const settings = await readDaily();
    assert.equal(settings.schemaVersion, 7);
    assert.equal(settings.profile, profile);
    assert.deepEqual(settings.masks, { ...masks, composer: false, search: false, infoPanels: false });
    assert.equal(dailyMasks(settings).composer, false);
    assert.deepEqual(await readDaily(), settings);
    assert.equal(writes, 1);
    assert.equal(JSON.stringify(settings).includes("private"), false);
  }
  assert.throws(() => migrateDaily({ schemaVersion: 5, revision: 21, profile: "custom", masks }));
  assert.throws(() => migrateDaily({ schemaVersion: 4, revision: 21, profile: "custom", masks: { ...masks, media: undefined } }));
});

test("draft-only choice survives presets, persists only booleans and is rejected if malformed", async () => {
  const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: true, search: false, infoPanels: false };
  const custom = nextDaily(DEFAULT_DAILY, "custom", masks);
  for (const profile of ["off", "shared"]) {
    const preset = nextDaily(custom, profile);
    assert.equal(dailyMasks(preset).composer, false);
    assert.deepEqual(dailyMasks(nextDaily(preset, "custom")), masks);
  }
  const local = {};
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(local); },
    async set(value) { Object.assign(local, value); },
  } }, tabs: { async query() { return []; } } };
  await setDailySettings("custom", { ...masks, draft: "private" });
  assert.deepEqual(local[DAILY_KEY].masks, masks);
  assert.equal(JSON.stringify(local).includes("private"), false);
  for (const composer of [undefined, null, "true", 1])
    assert.throws(() => nextDaily(custom, "custom", { ...masks, composer }));
  assert.throws(() => nextDaily(custom, "unsupported"));
});

test("draft verification rejects missing, stale, old and contradictory replies without forwarding page content", async () => {
  const settings = nextDaily(DEFAULT_DAILY, "custom", {
    names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: true, search: false, infoPanels: false,
  });
  const base = { version: 7, infoPhase: "off", searchPhase: "off", revision: settings.revision, listPhase: "off", headerPhase: "off", messagePhase: "off", mediaPhase: "off", rows: 0, blockedRows: 0 };
  const states = [
    { ...base, phase: "ready", composerPhase: "ready" },
    { ...base, phase: "ready", composerPhase: "absent" },
    { ...base, phase: "partial", composerPhase: "partial", draft: "private" },
    { ...base, phase: "partial", composerPhase: "blocked" },
    { ...base, phase: "blocked", composerPhase: "pending" },
    { ...base, phase: "ready", composerPhase: "off" },
    { ...base, phase: "ready", composerPhase: "partial" },
    { ...base, version: 4, phase: "ready", composerPhase: "ready" },
    { ...base, revision: settings.revision - 1, phase: "ready", composerPhase: "ready" },
    { ...base, phase: "ready" },
  ];
  globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return states.map((_, id) => ({ id })); },
      async sendMessage(id) { return { ok: true, dailyDocument: states[id] }; } } };
  const result = await getDailyStatus();
  assert.deepEqual([result.composerVerifiedTabs, result.composerAbsentTabs, result.composerPartialTabs, result.composerBlockedTabs], [1, 1, 1, 2]);
  assert.deepEqual([result.verifiedTabs, result.partialTabs, result.blockedTabs, result.unavailableTabs], [2, 2, 1, 5]);
  assert.equal(result.messageVerifiedTabs, 0);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
