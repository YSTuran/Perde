import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, dailyMasks, dailyActive, nextDaily, validDaily, migrateDaily } from "../dist/shared/daily.js";
import { readDaily, getDailyStatus, setDailySettings } from "../dist/background/daily.js";

function harness(tabs = [{ id: 1 }]) {
  const local = { "perde.protectionState": { schemaVersion: 1, mode: "locked", revision: 13, updatedAt: 1 } };
  const sent = [], writes = [];
  let respond = (_id, message) => {
    const settings = message.settings ?? local[DAILY_KEY] ?? DEFAULT_DAILY, m = dailyMasks(settings);
    return { ok: true, dailyDocument: { version: 7, revision: settings.revision,
      phase: dailyActive(settings) ? "ready" : "off",
      listPhase: m.names || m.avatars || m.previews ? "ready" : "off",
      headerPhase: m.headerNames || m.headerAvatars ? "ready" : "off",
      messagePhase: m.messageText ? "ready" : "off",
      mediaPhase: m.media ? "ready" : "off",
      composerPhase: m.composer ? "ready" : "off",
      searchPhase: m.search ? "ready" : "off",
      infoPhase: m.infoPanels ? "ready" : "off",
      rows: m.names || m.avatars || m.previews ? 2 : 0, blockedRows: 0 } };
  };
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
test("new installs are off, common profile masks list and header, custom choices survive preset switches", () => {
  assert.equal(dailyActive(DEFAULT_DAILY), false);
  const choices = { names: false, avatars: true, previews: false, headerNames: true, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false };
  let settings = nextDaily(DEFAULT_DAILY, "custom", choices);
  const firstRevision = settings.revision;
  settings = nextDaily(settings, "shared");
  assert.deepEqual(dailyMasks(settings), { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: false, media: true, composer: false, search: false, infoPanels: false });
  assert.deepEqual(settings.masks, choices);
  settings = nextDaily(settings, "off");
  assert.equal(dailyActive(settings), false);
  settings = nextDaily(settings, "custom");
  assert.deepEqual(dailyMasks(settings), choices);
  assert.ok(settings.revision > firstRevision);
  assert.equal(DEFAULT_DAILY.revision, 0);
});
test("malformed and unknown profiles cannot be enabled; writes whitelist preferences", () => {
  for (const profile of ["unsupported", "", null, true]) assert.throws(() => nextDaily(DEFAULT_DAILY, profile));
  for (const masks of [null, {}, { names: true, avatars: true, previews: "yes" }])
    assert.throws(() => nextDaily(DEFAULT_DAILY, "custom", masks));
  for (const value of [null, {}, { ...DEFAULT_DAILY, revision: -1 },
    { ...DEFAULT_DAILY, revision: Infinity }, { ...DEFAULT_DAILY, schemaVersion: 1 }]) assert.equal(validDaily(value), false);
  const result = nextDaily(DEFAULT_DAILY, "custom", { ...DEFAULT_DAILY.masks, avatars: false, message: "private" });
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(dailyActive(nextDaily(DEFAULT_DAILY, "custom", { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false })), false);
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
    const phase = id === 1 ? "partial" : id === 2 ? "blocked" : "ready";
    return { ok: true, dailyDocument: { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision - (id === 5 ? 1 : 0),
      phase, listPhase: phase, headerPhase: "ready", messagePhase: "off", mediaPhase: "ready", rows: 2, blockedRows: id === 1 ? 1 : id === 7 ? 3 : 0 } };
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
  const choices = { names: false, avatars: true, previews: false, headerNames: false, headerAvatars: true, messageText: false, media: false, composer: false, search: false, infoPanels: false };
  const first = setDailySettings("custom", choices);
  const second = setDailySettings("shared");
  const third = setDailySettings("off");
  const statuses = await Promise.all([first, second, third]);
  assert.deepEqual(statuses.map((s) => s.settings.profile), ["custom", "shared", "off"]);
  assert.ok(statuses[0].settings.revision < statuses[1].settings.revision);
  assert.ok(statuses[1].settings.revision < statuses[2].settings.revision);
  assert.equal(h.local[DAILY_KEY].profile, "off");
  await assert.rejects(setDailySettings("unsupported"));
  const restored = await setDailySettings("custom");
  assert.deepEqual(restored.settings.masks, choices);
});
test("no open tabs saves preferences without inventing verification", async () => {
  harness([]);
  const result = await setDailySettings("shared");
  assert.equal(result.totalTabs, 0);
  assert.equal(result.verifiedTabs, 0);
});

test("v1 migration preserves each profile and custom flags and is persisted only once", async () => {
  for (const profile of ["off", "shared", "custom"]) {
    const h = harness();
    const choices = { names: false, avatars: true, previews: false };
    h.local[DAILY_KEY] = { schemaVersion: 1, revision: 42, profile, masks: choices, privateText: "do not keep" };
    const first = await readDaily(), second = await readDaily();
    assert.equal(first.profile, profile);
    assert.deepEqual(first.masks, { ...choices, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false });
    assert.equal(first.schemaVersion, 7);
    assert.ok(first.revision > 42);
    assert.deepEqual(first, second);
    assert.deepEqual(h.local[DAILY_KEY], first);
    assert.equal(h.writes.length, 1);
    assert.equal(JSON.stringify(first).includes("privateText"), false);
  }
});
test("migration and concurrent preference writes cannot restore a stale legacy profile", async () => {
  const h = harness();
  h.local[DAILY_KEY] = { schemaVersion: 1, revision: 7, profile: "shared",
    masks: { names: true, avatars: false, previews: false } };
  const [old, changed, latest] = await Promise.all([
    readDaily(), setDailySettings("custom", { ...DEFAULT_DAILY.masks, headerNames: true }), readDaily(),
  ]);
  assert.ok(changed.settings.revision > old.revision);
  assert.deepEqual(latest, changed.settings);
  assert.equal(latest.masks.headerNames, true);
});
test("malformed v2 settings cannot be misread as v1 and revision overflow refuses a write", () => {
  assert.throws(() => migrateDaily({ schemaVersion: 2, revision: 2, profile: "custom",
    masks: { names: true, avatars: false, previews: true } }));
  assert.throws(() => migrateDaily({ schemaVersion: 1, revision: 2, profile: "custom", masks: {} }));
  assert.throws(() => nextDaily({ ...DEFAULT_DAILY, revision: Number.MAX_SAFE_INTEGER }, "shared"));
});
test("a failed migration write cannot silently replace saved custom preferences with defaults", async () => {
  const h = harness();
  const legacy = { schemaVersion: 1, revision: 5, profile: "custom",
    masks: { names: false, avatars: true, previews: false } };
  h.local[DAILY_KEY] = structuredClone(legacy);
  let attempts = 0;
  chrome.storage.local.set = async () => { attempts++; throw new Error("Disk failure"); };
  await assert.rejects(setDailySettings("shared"), /Disk failure/);
  assert.deepEqual(h.local[DAILY_KEY], legacy);
  assert.equal(attempts, 1);
});
test("old, incomplete and contradictory region acknowledgements cannot claim protection", async () => {
  const h = harness();
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  const base = { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision, phase: "ready",
    listPhase: "ready", headerPhase: "ready", messagePhase: "off", mediaPhase: "ready", rows: 2, blockedRows: 0 };
  for (const status of [{ ...base, version: 1 }, { ...base, version: 2 }, { ...base, version: 3 }, { ...base, version: 4 }, { ...base, version: 5 }, { ...base, version: 6 }, { ...base, infoPhase: undefined }, { ...base, searchPhase: undefined }, { ...base, composerPhase: undefined }, { ...base, mediaPhase: undefined }, { ...base, messagePhase: undefined }, { ...base, headerPhase: undefined },
    { ...base, headerPhase: "off" }, { ...base, headerPhase: "blocked" },
    { ...base, listPhase: "off" }, { ...base, blockedRows: 1 }]) {
    h.respond(() => ({ ok: true, dailyDocument: status }));
    const result = await getDailyStatus();
    assert.equal(result.verifiedTabs, 0);
    assert.equal(result.unavailableTabs, 1);
  }
});
test("header-only and list-only profiles have independent verification; absent is not header verified", async () => {
  const h = harness();
  const masks = { names: false, avatars: false, previews: false, headerNames: true, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false };
  let result = await setDailySettings("custom", masks);
  assert.equal(result.headerVerifiedTabs, 1);
  assert.equal(result.listVerifiedTabs, 0);
  result = await setDailySettings("custom", { ...masks, names: true, headerNames: false });
  assert.equal(result.headerVerifiedTabs, 0);
  assert.equal(result.listVerifiedTabs, 1);
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  h.respond(() => ({ ok: true, dailyDocument: { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision,
    phase: "ready", listPhase: "ready", headerPhase: "absent", messagePhase: "off", mediaPhase: "ready", rows: 2, blockedRows: 0 } }));
  result = await getDailyStatus();
  assert.equal(result.headerAbsentTabs, 1);
  assert.equal(result.headerVerifiedTabs, 0);
});

test("header diagnostics whitelist reason codes and never relay page text", async () => {
  const h = harness([{ id: 1 }, { id: 2 }, { id: 3 }]);
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  h.respond((id) => ({ ok: true, dailyDocument: { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision,
    phase: "partial", listPhase: "ready", headerPhase: "blocked", messagePhase: "off", mediaPhase: "ready", rows: 2, blockedRows: 0,
    headerIssue: id === 1 ? "title" : id === 2 ? "controls" : "Private contact name",
    text: "private content", src: "private image URL" } }));
  const result = await getDailyStatus();
  assert.deepEqual(result.headerIssues, [{ code: "title", tabs: 1 }, { code: "controls", tabs: 1 }]);
  assert.equal(result.headerBlockedTabs, 3);
  assert.equal(result.verifiedTabs, 0);
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(JSON.stringify(result).includes("Private"), false);
});

test("partially recognized headers count applied masks separately from fully verified headers", async () => {
  const h = harness([{ id: 1 }, { id: 2 }]);
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  h.respond((id) => ({ ok: true, dailyDocument: { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision,
    phase: id === 1 ? "partial" : "ready", listPhase: "ready", headerPhase: id === 1 ? "partial" : "ready", messagePhase: "off", mediaPhase: "ready",
    ...(id === 1 ? { headerIssue: "controls" } : {}), rows: 2, blockedRows: 0 } }));
  const result = await getDailyStatus();
  assert.equal(result.verifiedTabs, 1);
  assert.equal(result.partialTabs, 1);
  assert.equal(result.headerVerifiedTabs, 1);
  assert.equal(result.headerPartialTabs, 1);
  assert.equal(result.headerBlockedTabs, 0);
  assert.deepEqual(result.headerIssues, [{ code: "controls", tabs: 1 }]);
});
test("hidden extras are informational only when every tab confirms the remaining controls and masks", async () => {
  const h = harness([{ id: 1 }, { id: 2 }]);
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "intensive");
  const doc = { version: 7, revision: h.local[DAILY_KEY].revision, phase: "partial", rows: 20, blockedRows: 1,
    headerPhase: "partial", headerIssue: "controls", listPhase: "partial", messagePhase: "partial", mediaPhase: "partial",
    partialRowsOnly: true, searchPhase: "ready", composerPhase: "ready", infoPhase: "absent" };
  for (const [change, informational] of [
    [{}, true], [{ partialRowsOnly: undefined }, false], [{ blockedRows: 20 }, false],
    [{ headerPhase: "blocked", headerIssue: "avatar" }, false], [{ messagePhase: "blocked" }, false],
    [{ mediaPhase: "blocked" }, false], [{ infoPhase: "partial" }, false], [{ searchPhase: "partial" }, false],
    [{ composerPhase: "partial" }, false], [{ phase: "blocked", listPhase: "blocked" }, false],
    [{ revision: -1 }, false],
  ]) {
    h.respond((id) => ({ ok: true, dailyDocument: id === 1 ? doc : { ...doc, ...change } }));
    assert.equal((await getDailyStatus()).hiddenItemsOnly, informational, JSON.stringify(change));
  }
});

test("a partial header must not claim full success or hide missing identity/tooltip failures", async () => {
  const h = harness();
  h.local[DAILY_KEY] = nextDaily(DEFAULT_DAILY, "shared");
  const status = { version: 7, infoPhase: "off", searchPhase: "off", composerPhase: "off", revision: h.local[DAILY_KEY].revision, phase: "partial",
    listPhase: "ready", headerPhase: "partial", headerIssue: "controls", messagePhase: "off", mediaPhase: "ready", rows: 2, blockedRows: 0 };
  for (const patch of [{ phase: "ready" }, { headerIssue: "title" }, { headerIssue: "tooltip" },
    { headerIssue: undefined }]) {
    h.respond(() => ({ ok: true, dailyDocument: { ...status, ...patch } }));
    const result = await getDailyStatus();
    assert.equal(result.unavailableTabs, 1);
    assert.equal(result.verifiedTabs, 0);
    assert.equal(result.headerPartialTabs, 0);
  }
});
