import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, migrateDaily } from "../dist/shared/daily.js";
import { getDailyStatus } from "../dist/background/daily.js";

test("v2 migration preserves each profile and header choices without opting into message masking", () => {
  const masks = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false };
  for (const profile of ["off", "shared", "custom"]) {
    const upgraded = migrateDaily({ schemaVersion: 2, revision: 42, profile, masks, text: "private" });
    assert.equal(upgraded.schemaVersion, 7);
    assert.equal(upgraded.profile, profile);
    assert.ok(upgraded.revision > 42);
    assert.deepEqual(upgraded.masks, { ...masks, messageText: false, media: false, composer: false, search: false, infoPanels: false });
    assert.equal(JSON.stringify(upgraded).includes("private"), false);
  }
  assert.throws(() => migrateDaily({ schemaVersion: 3, revision: 42, profile: "custom", masks }));
});

test("message-only preference is independent and survives shared and off presets", () => {
  const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: true, media: false, composer: false, search: false, infoPanels: false };
  const custom = nextDaily(DEFAULT_DAILY, "custom", masks);
  const shared = nextDaily(custom, "shared");
  assert.equal(dailyMasks(shared).messageText, false);
  assert.equal(shared.masks.messageText, true);
  const off = nextDaily(shared, "off");
  assert.equal(dailyMasks(off).messageText, false);
  assert.deepEqual(dailyMasks(nextDaily(off, "custom")), masks);
});

test("message verification distinguishes absent, partial, blocked, stale and legacy documents", async () => {
  const settings = nextDaily(DEFAULT_DAILY, "custom", {
    names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: true, media: false, composer: false, search: false, infoPanels: false,
  });
  const base = { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", mediaPhase: "off", revision: settings.revision, listPhase: "off", headerPhase: "off", rows: 0, blockedRows: 0 };
  const statuses = [
    { ...base, phase: "ready", messagePhase: "ready" },
    { ...base, phase: "ready", messagePhase: "absent" },
    { ...base, phase: "partial", messagePhase: "partial", text: "private" },
    { ...base, phase: "partial", messagePhase: "blocked" },
    { ...base, phase: "blocked", messagePhase: "pending" },
    { ...base, phase: "ready", messagePhase: "off" },
    { ...base, phase: "ready", messagePhase: "partial" },
    { ...base, version: 2, phase: "ready", messagePhase: "ready" },
    { ...base, revision: settings.revision - 1, phase: "ready", messagePhase: "ready" },
    { ...base, phase: "ready" },
  ];
  globalThis.chrome = {
    storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
    tabs: { async query() { return statuses.map((_, id) => ({ id })); },
      async sendMessage(id) { return { ok: true, dailyDocument: statuses[id] }; } },
  };
  const result = await getDailyStatus();
  assert.equal(result.messageVerifiedTabs, 1);
  assert.equal(result.messageAbsentTabs, 1);
  assert.equal(result.messagePartialTabs, 1);
  assert.equal(result.messageBlockedTabs, 2);
  assert.equal(result.verifiedTabs, 2);
  assert.equal(result.partialTabs, 2);
  assert.equal(result.blockedTabs, 1);
  assert.equal(result.unavailableTabs, 5);
  assert.equal(result.listVerifiedTabs, 0);
  assert.equal(result.headerVerifiedTabs, 0);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
