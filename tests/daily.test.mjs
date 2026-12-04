import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, dailyActive, nextDaily, validDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus, setDailySettings } from "../dist/background/daily.js";

function harness(tabs = [{ id: 1 }]) {
  const local = { "perde.protectionState": { schemaVersion: 1, mode: "locked", revision: 13, updatedAt: 1 } };
  const sent = [], writes = [];
  let respond = (_id, message) => ({ ok: true, dailyDocument: { version: 1,
    revision: (message.settings ?? local[DAILY_KEY] ?? DEFAULT_DAILY).revision,
    phase: dailyActive(message.settings ?? local[DAILY_KEY] ?? DEFAULT_DAILY) ? "ready" : "off",
    rows: 2, blockedRows: 0 } });
  globalThis.chrome = {
    storage: { local: {
      async get(key) { return structuredClone({ [key]: local[key] }); },
      async set(value) { writes.push(structuredClone(value)); Object.assign(local, structuredClone(value)); },
    } },
    tabs: {
      async query(query) { assert.equal(query.url, "https://web.whatsapp.com/*"); return tabs; },
      async sendMessage(id, message, options) {
        assert.equal(options.frameId, 0); sent.push({ id, message }); return respond(id, message);
      },
    },
  };
  return { local, sent, writes, respond(fn) { respond = fn; } };
}
test("new installs are off, common profile masks all three fields, custom choices survive preset switches", () => {
  assert.equal(dailyActive(DEFAULT_DAILY), false);
  const choices = { names: false, avatars: true, previews: false };
  let settings = nextDaily(DEFAULT_DAILY, "custom", choices);
  const firstRevision = settings.revision;
  settings = nextDaily(settings, "shared");
  assert.deepEqual(dailyMasks(settings), { names: true, avatars: true, previews: true });
  assert.deepEqual(settings.masks, choices);
  settings = nextDaily(settings, "off");
  assert.equal(dailyActive(settings), false);
  settings = nextDaily(settings, "custom");
  assert.deepEqual(dailyMasks(settings), choices);
  assert.ok(settings.revision > firstRevision);
  assert.equal(DEFAULT_DAILY.revision, 0);
});
test("malformed and unfinished profiles cannot be enabled; writes whitelist preferences", () => {
  for (const profile of ["intensive", "", null, true]) assert.throws(() => nextDaily(DEFAULT_DAILY, profile));
  for (const masks of [null, {}, { names: true, avatars: true, previews: "yes" }])
    assert.throws(() => nextDaily(DEFAULT_DAILY, "custom", masks));
  for (const value of [null, {}, { ...DEFAULT_DAILY, revision: -1 },
    { ...DEFAULT_DAILY, revision: Infinity }, { ...DEFAULT_DAILY, schemaVersion: 2 }]) assert.equal(validDaily(value), false);
  const result = nextDaily(DEFAULT_DAILY, "custom", { names: true, avatars: false, previews: true, message: "private" });
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(dailyActive(nextDaily(DEFAULT_DAILY, "custom", { names: false, avatars: false, previews: false })), false);
});
test("missing storage defaults off, corrupt storage refuses an implicit reveal, explicit off recovers", async () => {
  const h = harness();
  assert.deepEqual(await readDaily(), DEFAULT_DAILY);
  h.local[DAILY_KEY] = { profile: "shared" };
  await assert.rejects(readDaily());
  await assert.rejects(getDailyStatus());
  const status = await setDailySettings("off");
  assert.equal(status.settings.profile, "off");
  assert.equal(status.verifiedTabs, 1);
  assert.ok(status.settings.revision > 0);
});
test("settings apply to every live WhatsApp tab without changing the full lock or persisting content", async () => {
  const h = harness([{ id: 1 }, { id: 2 }]);
  const protection = structuredClone(h.local["perde.protectionState"]);
  const result = await setDailySettings("shared");
  assert.equal(result.verifiedTabs, 2);
  assert.equal(result.unavailableTabs, 0);
  assert.deepEqual(h.sent.map((d) => d.id), [1, 2]);
  assert.ok(h.sent.every((d) => d.message.kind === "APPLY_DAILY_SETTINGS"));
  assert.deepEqual(h.local["perde.protectionState"], protection);
  assert.equal(h.writes.length, 1);
  assert.deepEqual(Object.keys(h.writes[0]), [DAILY_KEY]);
  assert.deepEqual(Object.keys(h.local[DAILY_KEY]).sort(), ["schemaVersion", "profile", "masks", "revision"].sort());
});
test("partial, blocked, discarded, missing and stale acknowledgements remain distinct", async () => {
  const h = harness([{ id: 1 }, { id: 2 }, { id: 3, discarded: true }, { id: 4 }, { id: 5 }, { id: 6 }, { id: 7 }]);
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  h.respond((id) => {
    if (id === 4) throw new Error("Document gone");
    return { ok: true, dailyDocument: { version: 1, revision: h.local[DAILY_KEY].revision - (id === 5 ? 1 : 0),
      phase: id === 1 ? "partial" : id === 2 ? "blocked" : "ready", rows: 2, blockedRows: id === 1 ? 1 : id === 7 ? 3 : 0 } };
  });
  const result = await getDailyStatus();
  assert.deepEqual([result.totalTabs, result.verifiedTabs, result.partialTabs, result.blockedTabs, result.unavailableTabs], [7, 1, 1, 1, 4]);
  assert.ok(!h.sent.some((d) => d.id === 3));
});
test("a lost content reply has a deadline and is never reported as verified", async () => {
  const h = harness(); h.respond(() => new Promise(() => {}));
  const result = await setDailySettings("shared");
  assert.equal(result.unavailableTabs, 1);
  assert.equal(result.verifiedTabs, 0);
  assert.equal(h.local[DAILY_KEY].profile, "shared");
});
test("rapid changes are serialized; a rejected change does not poison the next one", async () => {
  const h = harness();
  const choices = { names: false, avatars: true, previews: false };
  const first = setDailySettings("custom", choices);
  const second = setDailySettings("shared");
  const third = setDailySettings("off");
  const statuses = await Promise.all([first, second, third]);
  assert.deepEqual(statuses.map((s) => s.settings.profile), ["custom", "shared", "off"]);
  assert.ok(statuses[0].settings.revision < statuses[1].settings.revision);
  assert.ok(statuses[1].settings.revision < statuses[2].settings.revision);
  assert.equal(h.local[DAILY_KEY].profile, "off");
  await assert.rejects(setDailySettings("intensive"));
  const restored = await setDailySettings("custom");
  assert.deepEqual(restored.settings.masks, choices);
});
test("no open tabs saves preferences without inventing verification", async () => {
  harness([]);
  const result = await setDailySettings("shared");
  assert.equal(result.totalTabs, 0);
  assert.equal(result.verifiedTabs, 0);
});
