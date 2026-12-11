import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, nextDaily, validDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, setDailySettings, getDailyStatus } from "../dist/background/daily.js";

const all = { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true,
  messageText: true, media: true, composer: true, search: true, infoPanels: true };
const choices = { ...all, names: false, headerNames: false, messageText: false, search: false };

test("intensive enables every daily mask without overwriting saved custom choices", () => {
  const custom = nextDaily(DEFAULT_DAILY, "custom", choices), before = structuredClone(custom);
  const intensive = nextDaily(custom, "intensive");
  assert.deepEqual(dailyMasks(intensive), all);
  assert.deepEqual(intensive.masks, choices);
  assert.deepEqual(custom, before);
  for (const profile of ["off", "shared", "intensive"]) {
    assert.deepEqual(nextDaily(nextDaily(intensive, profile), "custom").masks, choices);
  }
  const effective = dailyMasks(intensive);
  effective.names = false;
  assert.deepEqual(dailyMasks(intensive), all);
  // Editing a checkbox deliberately creates custom choices from the displayed preset.
  assert.deepEqual(nextDaily(intensive, "custom", { ...all, media: false }).masks, { ...all, media: false });
  assert.equal(DEFAULT_DAILY.profile, "off");
});

test("saved intensive settings round-trip without a schema migration or content fields", async () => {
  const saved = nextDaily(DEFAULT_DAILY, "intensive", choices);
  const local = { [DAILY_KEY]: saved }; let writes = 0;
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(local); }, async set() { writes++; },
  } } };
  assert.equal(validDaily(saved), true);
  assert.deepEqual(await readDaily(), saved);
  assert.equal(writes, 0);
  assert.deepEqual(migrateDaily({ ...saved, privateText: "private" }), saved);
  assert.equal(validDaily({ ...saved, masks: { ...choices, infoPanels: undefined } }), false);
  for (const schemaVersion of [1, 6]) assert.throws(() => migrateDaily({ ...saved, schemaVersion }));
});

test("intensive broadcasts to all tabs, requires every region and leaves lock/integrations untouched", async () => {
  const local = { [DAILY_KEY]: nextDaily(DEFAULT_DAILY, "custom", choices),
    "perde.protectionState": { mode: "locked", revision: 30 },
    meetingPreferences: { meet: false, zoom: true, teams: false } };
  const original = structuredClone(local), sent = [], writes = [];
  let variant = "ready";
  globalThis.chrome = { storage: { local: {
    async get() { return structuredClone(local); },
    async set(value) { writes.push(value); Object.assign(local, structuredClone(value)); },
  } }, tabs: {
    async query() { return [{ id: 1 }, { id: 2 }]; },
    async sendMessage(id, message) {
      sent.push({ id, message });
      const settings = message.settings ?? local[DAILY_KEY];
      const status = { version: 7, revision: settings.revision, phase: "ready", rows: 2, blockedRows: 0,
        listPhase: "ready", headerPhase: "ready", messagePhase: "ready", mediaPhase: "ready",
        composerPhase: "ready", searchPhase: "ready", infoPhase: "absent" };
      if (id === 2 && variant === "off") status.composerPhase = "off";
      if (id === 2 && variant === "stale") status.revision--;
      if (id === 2 && variant === "partial") { status.infoPhase = "partial"; status.phase = "partial"; }
      return { ok: true, dailyDocument: status };
    },
  } };
  const result = await setDailySettings("intensive");
  assert.equal(result.verifiedTabs, 2);
  assert.equal(result.infoVerifiedTabs, 0);
  assert.equal(result.infoAbsentTabs, 2);
  assert.deepEqual(sent.map(({ id }) => id), [1, 2]);
  assert.ok(sent.every(({ message }) => message.settings.profile === "intensive"));
  assert.deepEqual((await readDaily()).masks, choices);
  assert.deepEqual(local["perde.protectionState"], original["perde.protectionState"]);
  assert.deepEqual(local.meetingPreferences, original.meetingPreferences);
  assert.deepEqual(Object.keys(writes[0]), [DAILY_KEY]);
  for (variant of ["off", "stale"]) {
    const current = await getDailyStatus();
    assert.equal(current.verifiedTabs, 1);
    assert.equal(current.unavailableTabs, 1);
  }
  variant = "partial";
  assert.equal((await getDailyStatus()).partialTabs, 1);
});
