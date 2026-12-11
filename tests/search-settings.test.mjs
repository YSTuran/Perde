import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus, setDailySettings } from "../dist/background/daily.js";

test("v5 migration keeps all choices, defaults search off, and persists only once", async () => {
  const masks = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false, messageText: true, media: true, composer: true };
  for (const profile of ["off", "shared", "custom"]) {
    const local = { [DAILY_KEY]: { schemaVersion: 5, revision: 31, profile, masks, query: "private" } };
    let writes = 0;
    globalThis.chrome = { storage: { local: {
      async get() { return structuredClone(local); },
      async set(value) { writes++; Object.assign(local, value); },
    } } };
    const settings = await readDaily();
    assert.equal(settings.schemaVersion, 7);
    assert.equal(settings.profile, profile);
    assert.deepEqual(settings.masks, { ...masks, search: false, infoPanels: false });
    assert.equal(dailyMasks(settings).search, false);
    assert.deepEqual(await readDaily(), settings);
    assert.equal(writes, 1);
    assert.equal(JSON.stringify(settings).includes("private"), false);
  }
  assert.throws(() => migrateDaily({ schemaVersion: 6, revision: 31, profile: "custom", masks }));
  assert.throws(() => migrateDaily({ schemaVersion: 5, revision: 31, profile: "custom", masks: { ...masks, composer: undefined } }));
});

test("search-only preferences survive presets and never persist query/result fields", async () => {
  const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: true, infoPanels: false };
  const custom = nextDaily(DEFAULT_DAILY, "custom", masks);
  for (const profile of ["off", "shared"]) {
    const preset = nextDaily(custom, profile);
    assert.equal(dailyMasks(preset).search, false);
    assert.deepEqual(dailyMasks(nextDaily(preset, "custom")), masks);
  }
  const local = {};
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(local); }, async set(value) { Object.assign(local, value); },
  } }, tabs: { async query() { return []; } } };
  await setDailySettings("custom", { ...masks, query: "private", results: ["private"] });
  assert.deepEqual(local[DAILY_KEY].masks, masks);
  assert.equal(JSON.stringify(local).includes("private"), false);
  for (const search of [undefined, null, "true", 1]) assert.throws(() => nextDaily(custom, "custom", { ...masks, search }));
});

test("search status independently rejects old, stale, missing and contradictory acknowledgements", async () => {
  const settings = nextDaily(DEFAULT_DAILY, "custom", {
    names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: true, infoPanels: false,
  });
  const base = { version: 7, infoPhase: "off", revision: settings.revision, listPhase: "off", headerPhase: "off", messagePhase: "off", mediaPhase: "off", composerPhase: "off", rows: 0, blockedRows: 0 };
  const states = [
    { ...base, phase: "ready", searchPhase: "ready" }, { ...base, phase: "ready", searchPhase: "absent" },
    { ...base, phase: "partial", searchPhase: "partial", query: "private" },
    { ...base, phase: "partial", searchPhase: "blocked" }, { ...base, phase: "blocked", searchPhase: "pending" },
    { ...base, phase: "ready", searchPhase: "off" }, { ...base, phase: "ready", searchPhase: "partial" },
    { ...base, version: 5, phase: "ready", searchPhase: "ready" },
    { ...base, revision: settings.revision - 1, phase: "ready", searchPhase: "ready" }, { ...base, phase: "ready" },
  ];
  globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return states.map((_, id) => ({ id })); }, async sendMessage(id) { return { ok: true, dailyDocument: states[id] }; } } };
  const result = await getDailyStatus();
  assert.deepEqual([result.searchVerifiedTabs, result.searchAbsentTabs, result.searchPartialTabs, result.searchBlockedTabs], [1, 1, 1, 2]);
  assert.deepEqual([result.verifiedTabs, result.partialTabs, result.blockedTabs, result.unavailableTabs], [2, 2, 1, 5]);
  assert.equal(JSON.stringify(result).includes("private"), false);
});

test("covered lists need an active search mask with matching protection, without invented row counts", async () => {
  let settings = nextDaily(DEFAULT_DAILY, "custom", { ...DEFAULT_DAILY.masks, search: true, infoPanels: false });
  let status = { version: 7, infoPhase: "off", revision: settings.revision, phase: "ready", listPhase: "covered", headerPhase: "off", messagePhase: "off", mediaPhase: "off", composerPhase: "off", searchPhase: "ready", rows: 0, blockedRows: 0 };
  globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return [{ id: 1 }]; }, async sendMessage() { return { ok: true, dailyDocument: status }; } } };
  assert.equal((await getDailyStatus()).listVerifiedTabs, 1);
  status = { ...status, rows: 3 };
  assert.equal((await getDailyStatus()).unavailableTabs, 1);
  status = { ...status, rows: 0, searchPhase: "absent" };
  assert.equal((await getDailyStatus()).unavailableTabs, 1);
  settings = nextDaily(settings, "custom", { ...settings.masks, search: false, infoPanels: false });
  status = { ...status, revision: settings.revision, searchPhase: "off" };
  assert.equal((await getDailyStatus()).unavailableTabs, 1);
});
