import test from "node:test";
import assert from "node:assert/strict";
import { installChromeMock, signal } from "./helpers/chrome-mock.mjs";

test("worker authenticates Teams platform/frame and reserves settings/unlock for its popup", async () => {
  const h = installChromeMock();
  h.local["perde.integrations.teams.enabled"] = true;
  h.chrome.tabs.query = async ({ url }) => url === "https://web.whatsapp.com/*" ? [{ id: 7 }] : [];
  let receiver;
  const scripts = new Map(), event = { addListener() {} };
  h.chrome.runtime = {
    async sendMessage() {},
    id: "extension", getURL: (path) => "chrome-extension://extension/" + path,
    onMessage: { addListener(fn) { receiver = fn; } }, onInstalled: event, onStartup: event,
  };
  h.chrome.commands = { onCommand: event };
  h.chrome.tabs.onRemoved = event;
  h.chrome.permissions.onRemoved = event;
  h.chrome.scripting = {
    async getRegisteredContentScripts({ ids }) { return [...scripts.values()].filter((s) => ids.includes(s.id)); },
    async registerContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async updateContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async unregisterContentScripts({ ids }) { for (const id of ids) scripts.delete(id); },
  };
  await import("../dist/background/service-worker.js?teams-test");
  for (let i = 0; i < 40; i++) await Promise.resolve();
  const send = (request, sender) => new Promise((resolve) => receiver(request, sender, resolve));
  const teams = { id: "extension", tab: { id: 3, url: "https://teams.microsoft.com/" },
    url: "https://teams.cloud.microsoft/v2/", frameId: 2, documentId: "teams-child", documentLifecycle: "active" };
  const meet = { ...teams, tab: { id: 4, url: "https://meet.google.com/abc-defg-hij" },
    url: "https://meet.google.com/abc-defg-hij", frameId: 0, documentId: "meet" };
  const zoom = { ...teams, tab: { id: 5, url: "https://app.zoom.us/" },
    url: "https://app.zoom.us/wc/123", frameId: 0, documentId: "zoom" };
  const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
  const teamsRequest = { kind: "MEETING_SIGNAL", signal: { ...signal(), platform: "teams" } };
  assert.equal((await send(teamsRequest, meet)).ok, false);
  assert.equal((await send(teamsRequest, zoom)).ok, false);
  assert.equal((await send({ kind: "MEETING_SIGNAL", signal: { ...signal(), platform: "zoom" } }, teams)).ok, false);
  assert.equal((await send({ kind: "MEETING_SIGNAL", signal: signal() }, teams)).ok, false);
  assert.equal((await send(teamsRequest, { ...teams, tab: { id: 3, url: "https://evil.test/" } })).ok, false);
  assert.equal((await send({ kind: "SET_TEAMS_INTEGRATION", enabled: false }, teams)).ok, false);
  assert.equal((await send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" }, teams)).ok, false);
  assert.equal(h.local["perde.protectionState"], undefined);
  assert.equal((await send({ kind: "TEAMS_BRIDGE_READY" }, teams)).bridgeRegistered, true);
  const lock = await send(teamsRequest, teams);
  assert.equal(lock.state.mode, "locked");
  assert.equal(lock.verification.verifiedTabs, 1);
  assert.equal((await send({ kind: "GET_TEAMS_DIAGNOSTICS" }, teams)).ok, false);
  assert.equal((await send({ kind: "GET_TEAMS_DIAGNOSTICS" }, popup)).diagnostics.records.length, 1);
  assert.equal((await send({ kind: "SET_TEAMS_INTEGRATION", enabled: false }, popup)).ok, true);
  assert.equal((await send(teamsRequest, teams)).ok, false);
  assert.equal(h.local["perde.protectionState"].mode, "locked");
  assert.equal(h.local["perde.integrations.meet.enabled"], true);
  await send({ kind: "SET_TEAMS_INTEGRATION", enabled: true }, popup);
  h.chrome.permissions.contains = async () => false;
  assert.equal((await send(teamsRequest, teams)).ok, false);
  assert.equal((await send({ kind: "TEAMS_BRIDGE_READY" }, teams)).ok, false);
});
