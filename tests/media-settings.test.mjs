import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus } from "../dist/background/daily.js";

test("v3 migration keeps message and header choices; media defaults off for custom, on for shared", async () => {
  const masks = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false, messageText: true };
  for (const profile of ["off", "shared", "custom"]) {
    const local = { [DAILY_KEY]: { schemaVersion: 3, revision: 12, profile, masks, mediaUrl: "private" } };
    let writes = 0;
    globalThis.chrome = { storage: { local: {
      async get() { return structuredClone(local); },
      async set(value) { writes++; Object.assign(local, value); },
    } } };
    const settings = await readDaily();
    assert.equal(settings.schemaVersion, 7);
    assert.equal(settings.profile, profile);
    assert.deepEqual(settings.masks, { ...masks, media: false, composer: false, search: false, infoPanels: false });
    assert.equal(dailyMasks(settings).media, profile === "shared");
    assert.deepEqual(await readDaily(), settings);
    assert.equal(writes, 1);
    assert.equal(JSON.stringify(settings).includes("private"), false);
  }
  assert.throws(() => migrateDaily({ schemaVersion: 4, revision: 12, profile: "custom", masks }));
  assert.throws(() => migrateDaily({ schemaVersion: 3, revision: 12, profile: "custom", masks: { ...masks, messageText: undefined } }));
});

test("independent media choice survives off/shared switches and never enables the intensive preset", () => {
  const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: true, composer: false, search: false, infoPanels: false };
  const custom = nextDaily(DEFAULT_DAILY, "custom", masks);
  const off = nextDaily(custom, "off");
  assert.equal(dailyMasks(off).media, false);
  assert.deepEqual(dailyMasks(nextDaily(nextDaily(off, "shared"), "custom")), masks);
  assert.throws(() => nextDaily(custom, "intensive"));
});

test("media verification independently rejects stale, old and contradictory acknowledgements", async () => {
  const settings = nextDaily(DEFAULT_DAILY, "custom", {
    names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: true, composer: false, search: false, infoPanels: false,
  });
  const base = { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: settings.revision, listPhase: "off", headerPhase: "off", messagePhase: "off", rows: 0, blockedRows: 0 };
  const states = [
    { ...base, phase: "ready", mediaPhase: "ready" },
    { ...base, phase: "ready", mediaPhase: "absent" },
    { ...base, phase: "partial", mediaPhase: "partial", fileName: "private" },
    { ...base, phase: "partial", mediaPhase: "blocked" },
    { ...base, phase: "blocked", mediaPhase: "pending" },
    { ...base, phase: "ready", mediaPhase: "off" },
    { ...base, phase: "ready", mediaPhase: "partial" },
    { ...base, version: 3, phase: "ready", mediaPhase: "ready" },
    { ...base, revision: settings.revision - 1, phase: "ready", mediaPhase: "ready" },
    { ...base, phase: "ready" },
  ];
  globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return states.map((_, id) => ({ id })); },
      async sendMessage(id) { return { ok: true, dailyDocument: states[id] }; } } };
  const result = await getDailyStatus();
  assert.deepEqual([result.mediaVerifiedTabs, result.mediaAbsentTabs, result.mediaPartialTabs, result.mediaBlockedTabs], [1, 1, 1, 2]);
  assert.deepEqual([result.verifiedTabs, result.partialTabs, result.blockedTabs, result.unavailableTabs], [2, 2, 1, 5]);
  assert.equal(result.messageVerifiedTabs, 0);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
