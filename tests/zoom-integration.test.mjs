import test from "node:test";
import assert from "node:assert/strict";
import { installChromeMock, lockedState, signal } from "./helpers/chrome-mock.mjs";
import { isZoomPageUrl, isTrustedZoomContentScript, ZOOM_ORIGIN_PATTERN } from "../dist/shared/zoom.js";
import { getZoomIntegrationStatus, setZoomIntegrationEnabled, setZoomJoinLockEnabled,
  markZoomBridgeReady, forgetZoomBridge, reconcileZoomIntegration } from "../dist/background/zoom-integration.js";
import { handleMeetingSignal } from "../dist/background/meeting-handler.js";
import { getMeetDiagnostics } from "../dist/background/meet-diagnostics.js";
import { getZoomDiagnostics, clearZoomDiagnostics } from "../dist/background/zoom-diagnostics.js";
import { lockOnceForJoin } from "../dist/background/meet-join-once.js";

function setup() {
  const h = installChromeMock(), scripts = new Map();
  let permitted = true;
  h.chrome.runtime = { id: "test-extension" };
  h.chrome.permissions.contains = async ({ origins }) => origins[0] === ZOOM_ORIGIN_PATTERN ? permitted : true;
  h.chrome.scripting = {
    async getRegisteredContentScripts({ ids }) { return [...scripts.values()].filter((s) => ids.includes(s.id)); },
    async registerContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async updateContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async unregisterContentScripts({ ids }) { for (const id of ids) scripts.delete(id); },
  };
  h.chrome.tabs.query = async () => [];
  return { ...h, scripts, revoke() { permitted = false; } };
}

test("Zoom URL and sender checks reject lookalikes, nonmeeting signals, foreign parents and inactive documents", () => {
  const h = setup();
  for (const url of ["https://app.zoom.us/wc/123/join", "https://us02web.zoom.us/wc/123/start", "https://zoom.us/wc/join/123"])
    assert.equal(isZoomPageUrl(url, true), true);
  for (const url of ["https://zoom.us.evil.test/wc/123", "https://evilzoom.us/wc/123", "http://zoom.us/wc/123",
    "https://zoom.us:444/wc/123", "https://zoom.us/profile", "https://app.zoom.us/home", "https://zoomgov.com/wc/123"])
    assert.equal(isZoomPageUrl(url, true), false);
  const sender = { id: h.chrome.runtime.id, tab: { id: 1, url: "https://app.zoom.us/" },
    url: "https://us02web.zoom.us/wc/123/join", frameId: 2, documentId: "current", documentLifecycle: "active" };
  assert.equal(isTrustedZoomContentScript(sender, true), true);
  for (const override of [{ id: "foreign" }, { tab: { id: 1, url: "https://evil.test/" } },
    { frameId: -1 }, { documentId: undefined }, { documentLifecycle: "prerender" }, { url: "https://app.zoom.us/home" }])
    assert.equal(isTrustedZoomContentScript({ ...sender, ...override }, true), false);
});

test("Zoom is opt-in and independently registers early scripts; disabling or revocation never unlocks", async () => {
  const h = setup();
  assert.equal((await getZoomIntegrationStatus()).enabled, false);
  assert.equal((await getZoomIntegrationStatus()).lockOnJoin, false);
  await assert.rejects(setZoomJoinLockEnabled(true));
  await setZoomIntegrationEnabled(true);
  await setZoomJoinLockEnabled(true);
  assert.equal(h.scripts.size, 2);
  for (const script of h.scripts.values()) {
    assert.equal(script.runAt, "document_start");
    assert.equal(script.allFrames, true);
    assert.ok(script.matches.every((match) => match.includes("zoom.us")));
  }
  const disabled = await setZoomIntegrationEnabled(false);
  assert.equal(disabled.lockOnJoin, true);
  assert.equal(h.local["perde.integrations.meet.enabled"], true);
  assert.equal(h.local["perde.protectionState"], undefined);
  assert.equal(h.scripts.size, 0);
  await setZoomIntegrationEnabled(true);
  h.revoke();
  await reconcileZoomIntegration();
  assert.equal(h.local["perde.integrations.zoom.enabled"], false);
  assert.equal(h.local["perde.integrations.zoom.lockOnJoin"], true);
  assert.equal(h.scripts.size, 0);
});

test("Zoom probes exact documents, supports child frames, and rejects stale document readiness", async () => {
  const h = setup();
  await setZoomIntegrationEnabled(true); await setZoomJoinLockEnabled(true);
  h.chrome.tabs.query = async () => [{ id: 1 }];
  await markZoomBridgeReady({ tabId: 1, frameId: 0, documentId: "shell" });
  await markZoomBridgeReady({ tabId: 1, frameId: 4, documentId: "meeting" });
  const addressed = [];
  h.chrome.tabs.sendMessage = async (_id, message, options) => {
    addressed.push(options.documentId);
    if (message.kind === "GET_ZOOM_BRIDGE_STATUS") return { ok: true, bridgeStatus: { version: 1, ready: true } };
    return { ok: true, joinStatus: { version: 1, presence: options.documentId === "shell" ? "outside" : "joined", lock: "applied" } };
  };
  const result = await getZoomIntegrationStatus();
  assert.equal(result.readyZoomTabs, 1);
  assert.equal(result.childFrames, 1);
  assert.equal(result.joinDetection.joinedTabs, 1);
  assert.deepEqual(new Set(addressed), new Set(["shell", "meeting"]));
  h.chrome.tabs.sendMessage = async () => { throw new Error("Document no longer exists"); };
  const stale = await getZoomIntegrationStatus();
  assert.equal(stale.readyZoomTabs, 0);
  assert.equal(stale.reloadRequired, true);
  assert.equal(stale.joinDetection.unavailableTabs, 1);
  await forgetZoomBridge(1);
  assert.deepEqual(h.session["perde.integrations.zoom.documents"], []);
});

test("Zoom lock signals use their own settings and diagnostics; mixed-platform end never unlocks", async () => {
  const h = installChromeMock();
  const zoom = (type = "capture-requested") => ({ ...signal(type), platform: "zoom" });
  let locks = 0;
  const operations = { lock: async () => { locks++; return lockedState; }, readState: async () => lockedState };
  assert.equal((await handleMeetingSignal(zoom(), operations)).ok, false);
  h.local["perde.integrations.zoom.enabled"] = true;
  const result = await handleMeetingSignal(zoom(), operations, { tabId: 8, frameId: 3, documentId: "zoom" });
  assert.equal(result.verification.verifiedTabs, 2);
  assert.equal(locks, 1);
  await handleMeetingSignal(zoom("capture-ended"), operations);
  await handleMeetingSignal(signal("capture-error"), operations);
  assert.equal(locks, 1);
  assert.equal((await getZoomDiagnostics()).records.length, 2);
  assert.equal((await getMeetDiagnostics()).records.length, 1);
  assert.equal((await getZoomDiagnostics()).records[0].sourceFrame, "child");
  await clearZoomDiagnostics();
  assert.equal((await getZoomDiagnostics()).records.length, 0);
  assert.equal((await getMeetDiagnostics()).records.length, 1);
});

test("Zoom join locks once per document/frame and keeps manual unlock, separate from Meet", async () => {
  const h = installChromeMock();
  h.local["perde.integrations.zoom.enabled"] = true;
  const doc = { tabId: 8, documentId: "zoom", frameId: 2 };
  const join = { ...signal("meeting-joined"), platform: "zoom" };
  let locks = 0;
  const operations = { lock: async () => { locks++; return lockedState; }, readState: async () => ({ ...lockedState, mode: "unlocked" }) };
  assert.equal((await handleMeetingSignal(join, operations, doc)).ok, false);
  h.local["perde.integrations.zoom.lockOnJoin"] = true;
  await handleMeetingSignal(join, operations, doc);
  assert.equal(locks, 1);
  assert.equal((await handleMeetingSignal(join, operations, doc)).state.mode, "unlocked");
  assert.equal(locks, 1);
  const restart = await import("../dist/background/meet-join-once.js?zoom-restart");
  assert.equal(await restart.lockOnceForJoin(doc, join.attemptId, operations.lock, "zoom"), null);
  await lockOnceForJoin({ ...doc, frameId: 3 }, join.attemptId, operations.lock, "zoom");
  await lockOnceForJoin(doc, join.attemptId, operations.lock, "meet");
  assert.equal(locks, 3);
});
