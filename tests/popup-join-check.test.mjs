import { t, errorText } from "../dist/locale/ui.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

// Run the built popup against its actual markup IDs; only the unrelated report
// formatter and other platform panels are stubbed; clicks exercise the Meet lifecycle.
const code = (await readFile(new URL("../dist/popup/popup.js", import.meta.url), "utf8"))
  .replace(/^import .*;\r?\n/gm, "");
const html = await readFile(new URL("../dist/popup/popup.html", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
const meet = () => ({
  enabled: true, lockOnJoin: true, permissionGranted: true, scriptsRegistered: true,
  openMeetTabs: 1, readyMeetTabs: 1, reloadRequired: false,
  joinDetection: { joinedTabs: 0, outsideTabs: 1, unverifiedTabs: 0,
    unavailableTabs: 0, unknownTabs: 0, pendingTabs: 0, failedTabs: 0 },
});

async function setup() {
  const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, {
    textContent: "", disabled: false, hidden: false, checked: false, className: "",
    attributes: {}, listeners: {}, classList: { toggle() {} },
    setAttribute(key, value) { this.attributes[key] = value; },
    addEventListener(event, callback) { this.listeners[event] = callback; },
  }]));
  let serial = 0;
  const timers = new Map(), requests = [];
  const h = {
    elements, requests, timers,
    respond: async ({ kind }) => kind === "GET_MEET_INTEGRATION"
      ? { ok: true, meet: meet() } : { ok: true, state: { mode: "unlocked" } },
    click() { elements.refreshJoinButton.listeners.click(); },
  };
  vm.runInNewContext(code, {
    setOverview() {}, showLockOverview() {}, showMeetingOverview() {}, t, errorText, document: { getElementById: (id) => elements[id] },
    chrome: { storage: { onChanged: { addListener() {} } }, runtime: { sendMessage: (message) => {
      requests.push(message.kind); return h.respond(message);
    } } },
    Intl, Date, formatMeetTimingReport: () => "", initZoomPanel: () => {}, initTeamsPanel: () => {}, initPresentationPanel: () => {}, initPrivacyExtras: () => {}, initPinPanel: () => {}, initDailyPanel: () => {}, dailyActive: () => false,
    setTimeout: (fn) => { const id = ++serial; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
  });
  await flush();
  requests.length = 0;
  return h;
}

test("check button reports progress, prevents duplicate checks and reads state after join completes", async () => {
  const h = await setup();
  let finish;
  h.respond = ({ kind }) => kind === "GET_MEET_INTEGRATION"
    ? new Promise((resolve) => { finish = resolve; })
    : Promise.resolve({ ok: true, state: { mode: "locked" } });
  h.click();
  assert.equal(h.elements.refreshJoinButton.textContent, "Denetleniyor…");
  assert.equal(h.elements.refreshJoinButton.disabled, true);
  assert.equal(h.elements.meetJoinToggle.disabled, true);
  h.click();
  assert.deepEqual(h.requests, ["GET_MEET_INTEGRATION"]);
  const status = meet();
  status.joinDetection.outsideTabs = 0;
  status.joinDetection.joinedTabs = 1;
  finish({ ok: true, meet: status });
  await flush();
  assert.deepEqual(h.requests, ["GET_MEET_INTEGRATION", "GET_STATE"]);
  assert.equal(h.elements.statusBadge.textContent, "Kilitli");
  assert.match(h.elements.joinCheckFeedback.textContent, /Denetim tamamlandı/);
  assert.equal(h.elements.refreshJoinButton.disabled, false);
  assert.equal(h.elements.refreshJoinButton.textContent, "Durumu denetle");
  assert.equal(h.timers.size, 0);
});

test("an unchanged result still visibly completes the check", async () => {
  const h = await setup();
  h.click();
  await flush();
  assert.match(h.elements.joinCheckFeedback.textContent, /Denetim tamamlandı/);
  assert.match(h.elements.meetJoinStatus.textContent, /katılım bekleniyor/);
});

test("a lost worker response times out and leaves the check button usable", async () => {
  const h = await setup();
  h.respond = ({ kind }) => kind === "GET_MEET_INTEGRATION" ? new Promise(() => {})
    : Promise.resolve({ ok: true, state: { mode: "unlocked" } });
  h.click();
  for (const fn of [...h.timers.values()]) fn();
  await flush();
  assert.match(h.elements.joinCheckFeedback.textContent, /Denetim tamamlanamadı/);
  assert.equal(h.elements.refreshJoinButton.disabled, false);
});

test("check distinguishes absent observer, unknown controls and failed or pending lock", async () => {
  for (const [count, expected] of [
    ["unavailableTabs", /gözlemcisi yanıt vermedi/], ["unknownTabs", /kontrolleri tanınamadı/],
    ["failedTabs", /WhatsApp kilidi doğrulanamadı/], ["pendingTabs", /kilit yanıtı bekleniyor/],
  ]) {
    const h = await setup();
    const status = meet();
    Object.assign(status.joinDetection, { outsideTabs: 0, unverifiedTabs: 1, [count]: 1 });
    h.respond = async ({ kind }) => kind === "GET_MEET_INTEGRATION" ? { ok: true, meet: status }
      : { ok: true, state: { mode: "unlocked" } };
    h.click();
    await flush();
    assert.match(h.elements.meetJoinStatus.textContent, expected);
  }
});
