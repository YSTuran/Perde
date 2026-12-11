import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus, setDailySettings } from "../dist/background/daily.js";

test("v6 preserves search and all previous choices while new panel masking stays opt-in", async () => {
  const masks = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false, messageText: true, media: true, composer: true, search: true };
  for (const profile of ["off", "shared", "custom"]) {
    const local = { [DAILY_KEY]: { schemaVersion: 6, revision: 41, profile, masks, phone: "private" } };
    let writes = 0;
    globalThis.chrome = { storage: { local: {
      async get() { return structuredClone(local); }, async set(value) { writes++; Object.assign(local, value); },
    } } };
    const settings = await readDaily();
    assert.equal(settings.schemaVersion, 7);
    assert.equal(settings.profile, profile);
    assert.deepEqual(settings.masks, { ...masks, infoPanels: false });
    assert.equal(dailyMasks(settings).infoPanels, false);
    assert.deepEqual(await readDaily(), settings);
    assert.equal(writes, 1);
    assert.equal(JSON.stringify(settings).includes("private"), false);
  }
  assert.throws(() => migrateDaily({ schemaVersion: 7, revision: 41, profile: "custom", masks }));
  assert.throws(() => migrateDaily({ schemaVersion: 6, revision: 41, profile: "custom", masks: { ...masks, search: undefined } }));
});

test("panel-only preference survives presets and saves no contact/member data", async () => {
  const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: true };
  const custom = nextDaily(DEFAULT_DAILY, "custom", masks);
  for (const profile of ["off", "shared"]) {
    const preset = nextDaily(custom, profile);
    assert.equal(dailyMasks(preset).infoPanels, false);
    assert.deepEqual(dailyMasks(nextDaily(preset, "custom")), masks);
  }
  const local = {};
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(local); }, async set(value) { Object.assign(local, value); },
  } }, tabs: { async query() { return []; } } };
  await setDailySettings("custom", { ...masks, phone: "private", members: ["private"] });
  assert.deepEqual(local[DAILY_KEY].masks, masks);
  assert.equal(JSON.stringify(local).includes("private"), false);
  for (const infoPanels of [undefined, null, "true", 1]) assert.throws(() => nextDaily(custom, "custom", { ...masks, infoPanels }));
  assert.throws(() => nextDaily(custom, "unsupported"));
});

test("absent panels are not verified, and old/missing/contradictory replies cannot claim panel protection", async () => {
  const settings = nextDaily(DEFAULT_DAILY, "custom", {
    names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: true,
  });
  const base = { version: 7, revision: settings.revision, listPhase: "off", headerPhase: "off", messagePhase: "off", mediaPhase: "off", composerPhase: "off", searchPhase: "off", rows: 0, blockedRows: 0 };
  const states = [
    { ...base, phase: "ready", infoPhase: "ready" }, { ...base, phase: "ready", infoPhase: "absent" },
    { ...base, phase: "partial", infoPhase: "partial", phone: "private" },
    { ...base, phase: "partial", infoPhase: "blocked" }, { ...base, phase: "blocked", infoPhase: "pending" },
    { ...base, phase: "ready", infoPhase: "off" }, { ...base, phase: "ready", infoPhase: "partial" },
    { ...base, version: 6, phase: "ready", infoPhase: "ready" },
    { ...base, revision: settings.revision - 1, phase: "ready", infoPhase: "ready" }, { ...base, phase: "ready" },
  ];
  globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return states.map((_, id) => ({ id })); }, async sendMessage(id) { return { ok: true, dailyDocument: states[id] }; } } };
  const result = await getDailyStatus();
  assert.deepEqual([result.infoVerifiedTabs, result.infoAbsentTabs, result.infoPartialTabs, result.infoBlockedTabs], [1, 1, 1, 2]);
  assert.deepEqual([result.verifiedTabs, result.partialTabs, result.blockedTabs, result.unavailableTabs], [2, 2, 1, 5]);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
