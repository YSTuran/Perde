import { t, errorText } from "../dist/locale/ui.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const code = (await readFile(new URL("../dist/popup/teams-panel.js", import.meta.url), "utf8"))
  .replace(/^import .*;\r?\n/gm, "").replace("export function initTeamsPanel", "function initTeamsPanel");
const html = await readFile(new URL("../dist/popup/popup.html", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
function status(enabled = true) {
  return { enabled, lockOnJoin: false, permissionGranted: enabled, scriptsRegistered: enabled,
    openTeamsTabs: 1, readyTeamsTabs: enabled ? 1 : 0, readyFrames: enabled ? 1 : 0, childFrames: 0, reloadRequired: false,
    joinDetection: { joinedTabs: 0, outsideTabs: 1, unverifiedTabs: 0, unavailableTabs: 0, unknownTabs: 0, pendingTabs: 0, failedTabs: 0 } };
}
async function setup(initial = status()) {
  const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, {
    textContent: "", disabled: false, hidden: false, checked: false, className: "", open: false,
    attrs: {}, listeners: {}, classList: { toggle() {} },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(event, fn) { this.listeners[event] = fn; },
  }]));
  let serial = 0;
  const timers = new Map(), calls = [];
  const h = { elements, timers, calls,
    respond: async () => ({ ok: true, teams: initial }),
    permission: async () => true,
    fire(id, event = "click") { elements[id].listeners[event](); } };
  vm.runInNewContext(code + "\ninitTeamsPanel(refreshState);", {
    showMeetingOverview() {}, t, errorText, document: { getElementById: (id) => elements[id] }, Intl, Date,
    TEAMS_ORIGIN_PATTERNS: ["https://teams.microsoft.com/*", "https://teams.live.com/*", "https://teams.cloud.microsoft/*"], formatMeetTimingReport: (records) => "records:" + records.length,
    refreshState: async () => { calls.push("GET_STATE"); return true; },
    chrome: { runtime: { sendMessage(request) { calls.push(request.kind); return h.respond(request); } },
      permissions: {
        request(value) { calls.push(structuredClone(value)); return h.permission(); },
        async remove(value) { calls.push({ remove: structuredClone(value) }); return true; },
      } },
    setTimeout(fn) { const id = ++serial; timers.set(id, fn); return id; }, clearTimeout(id) { timers.delete(id); },
  });
  await flush(); calls.length = 0;
  return h;
}

test("Teams check shows progress and completion, suppresses repeated clicks, then reads protection state", async () => {
  const h = await setup();
  let finish;
  h.respond = () => new Promise((resolve) => { finish = resolve; });
  h.fire("refreshTeamsButton"); h.fire("refreshTeamsButton");
  assert.equal(h.elements.refreshTeamsButton.textContent, "Denetleniyor…");
  assert.deepEqual(h.calls, ["GET_TEAMS_INTEGRATION"]);
  finish({ ok: true, teams: status() }); await flush();
  assert.deepEqual(h.calls, ["GET_TEAMS_INTEGRATION", "GET_STATE"]);
  assert.match(h.elements.teamsFeedback.textContent, /Denetim tamamlandı/);
  assert.equal(h.elements.refreshTeamsButton.disabled, false);
  assert.equal(h.timers.size, 0);
});

test("Teams permission denial leaves automation off and does not touch Meet settings", async () => {
  const h = await setup(status(false));
  h.permission = async () => false;
  h.elements.teamsToggle.checked = true;
  h.fire("teamsToggle", "change"); await flush();
  assert.deepEqual(h.calls[0], { origins: ["https://teams.microsoft.com/*", "https://teams.live.com/*", "https://teams.cloud.microsoft/*"] });
  assert.equal(h.calls.includes("SET_TEAMS_INTEGRATION"), false);
  assert.equal(h.calls.some((call) => typeof call === "string" && /MEET|ZOOM/.test(call)), false);
  assert.equal(h.elements.teamsToggle.checked, false);
  assert.match(h.elements.teamsFeedback.textContent, /izin|izni/);
});

test("Teams enabling requests its own permission before settings; parent off keeps join preference", async () => {
  const h = await setup(status(false));
  h.respond = async (request) => {
    const next = status(request.enabled ?? false);
    next.lockOnJoin = true;
    return { ok: true, teams: next };
  };
  h.elements.teamsToggle.checked = true;
  h.fire("teamsToggle", "change"); await flush();
  assert.deepEqual(h.calls[0], { origins: ["https://teams.microsoft.com/*", "https://teams.live.com/*", "https://teams.cloud.microsoft/*"] });
  assert.ok(h.calls.indexOf("SET_TEAMS_INTEGRATION") > 0);
  h.elements.teamsToggle.checked = false;
  h.fire("teamsToggle", "change"); await flush();
  assert.equal(h.elements.teamsJoinToggle.checked, true);
  assert.equal(h.elements.teamsJoinToggle.disabled, true);
  assert.equal(h.calls.includes("SET_PROTECTION_MODE"), false);
});

test("Teams check timeout is recoverable and diagnostics clear targets only Teams", async () => {
  const h = await setup();
  h.respond = () => new Promise(() => {});
  h.fire("refreshTeamsButton");
  for (const fn of [...h.timers.values()]) fn();
  await flush();
  assert.match(h.elements.teamsFeedback.textContent, /tamamlanamadı/);
  assert.equal(h.elements.refreshTeamsButton.disabled, false);
  h.respond = async () => ({ ok: true, diagnostics: { records: [] } });
  h.calls.length = 0;
  h.fire("clearTeamsTimingButton"); await flush();
  assert.deepEqual(h.calls, ["CLEAR_TEAMS_DIAGNOSTICS"]);
  assert.equal(h.elements.teamsTimingReport.textContent, "records:0");
});
