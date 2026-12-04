import test from "node:test";
import assert from "node:assert/strict";
import { installChromeMock, signal } from "./helpers/chrome-mock.mjs";

test("worker authenticates Zoom platform/frame and reserves settings/unlock for its popup", async () => {
  const h = installChromeMock();
  h.local["perde.integrations.zoom.enabled"] = true;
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
  await import("../dist/background/service-worker.js?zoom-test");
  for (let i = 0; i < 40; i++) await Promise.resolve();
  const send = (request, sender) => new Promise((resolve) => receiver(request, sender, resolve));
  const zoom = { id: "extension", tab: { id: 3, url: "https://app.zoom.us/" },
    url: "https://us02web.zoom.us/wc/123/join", frameId: 2, documentId: "zoom-child", documentLifecycle: "active" };
  const meet = { ...zoom, tab: { id: 4, url: "https://meet.google.com/abc-defg-hij" },
    url: "https://meet.google.com/abc-defg-hij", frameId: 0, documentId: "meet" };
  const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
  const zoomRequest = { kind: "MEETING_SIGNAL", signal: { ...signal(), platform: "zoom" } };
  assert.equal((await send(zoomRequest, meet)).ok, false);
  assert.equal((await send({ kind: "MEETING_SIGNAL", signal: signal() }, zoom)).ok, false);
  assert.equal((await send(zoomRequest, { ...zoom, tab: { id: 3, url: "https://evil.test/" } })).ok, false);
  assert.equal((await send({ kind: "SET_ZOOM_INTEGRATION", enabled: false }, zoom)).ok, false);
  assert.equal((await send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" }, zoom)).ok, false);
  assert.equal(h.local["perde.protectionState"], undefined);
  assert.equal((await send({ kind: "ZOOM_BRIDGE_READY" }, zoom)).bridgeRegistered, true);
  const lock = await send(zoomRequest, zoom);
  assert.equal(lock.state.mode, "locked");
  assert.equal(lock.verification.verifiedTabs, 1);
  assert.equal((await send({ kind: "GET_ZOOM_DIAGNOSTICS" }, zoom)).ok, false);
  assert.equal((await send({ kind: "GET_ZOOM_DIAGNOSTICS" }, popup)).diagnostics.records.length, 1);
  assert.equal((await send({ kind: "SET_ZOOM_INTEGRATION", enabled: false }, popup)).ok, true);
  assert.equal((await send(zoomRequest, zoom)).ok, false);
  assert.equal(h.local["perde.protectionState"].mode, "locked");
  assert.equal(h.local["perde.integrations.meet.enabled"], true);
});
