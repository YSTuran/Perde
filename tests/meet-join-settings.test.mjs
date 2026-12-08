import test from "node:test";
import assert from "node:assert/strict";
import { installChromeMock } from "./helpers/chrome-mock.mjs";
import { getMeetIntegrationStatus, setMeetJoinLockEnabled, setMeetIntegrationEnabled,
  disableMeetAfterPermissionRemoval, reconcileMeetIntegration, markMeetBridgeReady, forgetMeetBridge } from "../dist/background/meet-integration.js";

function setup() {
  const mock = installChromeMock();
  let permission = true;
  const scripts = new Map([
    ["perde-meet-isolated-v1", { id: "perde-meet-isolated-v1", js: ["integrations/meet-isolated.js"] }],
    ["perde-meet-main-v1", { id: "perde-meet-main-v1", js: ["integrations/meet-main.js"] }],
  ]);
  mock.chrome.permissions.contains = async () => permission;
  mock.chrome.scripting = {
    async getRegisteredContentScripts() { return [...scripts.values()]; },
    async registerContentScripts(definitions) { for (const item of definitions) scripts.set(item.id, item); },
    async updateContentScripts(definitions) { for (const item of definitions) scripts.set(item.id, item); },
    async unregisterContentScripts({ ids }) { for (const id of ids) scripts.delete(id); },
  };
  mock.chrome.tabs.query = async () => [];
  return { ...mock, scripts, revoke() { permission = false; } };
}

test("join lock defaults off, persists while parent is off, and requires parent/permission to enable", async () => {
  const h = setup();
  assert.equal((await getMeetIntegrationStatus()).lockOnJoin, false);
  assert.equal((await setMeetJoinLockEnabled(true)).lockOnJoin, true);
  const disabled = await setMeetIntegrationEnabled(false);
  assert.equal(disabled.enabled, false);
  assert.equal(disabled.lockOnJoin, true);
  assert.equal(h.local["perde.protectionState"], undefined, "changing a preference must not unlock");
  await assert.rejects(setMeetJoinLockEnabled(true));
  await setMeetIntegrationEnabled(true);
  h.revoke();
  await disableMeetAfterPermissionRemoval();
  assert.equal((await getMeetIntegrationStatus()).lockOnJoin, true);
  await assert.rejects(setMeetJoinLockEnabled(true));
});

test("existing registered scripts are upgraded to include the join observer", async () => {
  const h = setup();
  await reconcileMeetIntegration();
  assert.deepEqual(h.scripts.get("perde-meet-isolated-v1").js,
    ["integrations/meet-isolated.js", "integrations/meet-join.js"]);
  assert.equal(h.scripts.get("perde-meet-isolated-v1").runAt, "document_start");
  assert.equal(h.scripts.get("perde-meet-isolated-v1").world, "ISOLATED");
});

test("join status distinguishes waiting, confirmed and unknown or pending documents", async () => {
  const h = setup();
  h.local["perde.integrations.meet.lockOnJoin"] = true;
  h.chrome.tabs.query = async () => [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
  h.chrome.tabs.sendMessage = async (id) => ({ ok: true, joinStatus: {
    version: 1, presence: id === 1 ? "outside" : id === 2 || id === 3 ? "joined" : "unknown",
    lock: id === 2 ? "applied" : id === 3 ? "pending" : "idle",
  } });
  assert.deepEqual((await getMeetIntegrationStatus()).joinDetection,
    { joinedTabs: 1, outsideTabs: 1, unverifiedTabs: 3,
      unavailableTabs: 0, unknownTabs: 2, pendingTabs: 1, failedTabs: 0 });
});

test("an old content script without the join listener is unverified", async () => {
  const h = setup();
  h.local["perde.integrations.meet.lockOnJoin"] = true;
  h.chrome.tabs.query = async () => [{ id: 1 }];
  h.chrome.tabs.sendMessage = async () => { throw new Error("No listener"); };
  assert.equal((await getMeetIntegrationStatus()).joinDetection.unverifiedTabs, 1);
  assert.equal((await getMeetIntegrationStatus()).joinDetection.unavailableTabs, 1);
});

test("failed lock and inactive observer are separate from unrecognized controls", async () => {
  const h = setup();
  h.local["perde.integrations.meet.lockOnJoin"] = true;
  h.chrome.tabs.query = async () => [{ id: 1 }, { id: 2 }, { id: 3 }];
  h.chrome.tabs.sendMessage = async (id) => ({ ok: true, joinStatus: {
    version: 1, presence: id === 1 ? "joined" : id === 2 ? "disabled" : "unknown",
    lock: id === 1 ? "unverified" : "idle",
  } });
  assert.deepEqual((await getMeetIntegrationStatus()).joinDetection,
    { joinedTabs: 0, outsideTabs: 0, unverifiedTabs: 3,
      unavailableTabs: 1, unknownTabs: 1, pendingTabs: 0, failedTabs: 1 });
});

test("Meet readiness ignores legacy tab flags and probes the exact current document", async () => {
  const h = setup();
  h.chrome.tabs.query = async () => [{ id: 1 }];
  h.session["perde.integrations.meet.readyTabs"] = [1];
  assert.equal((await getMeetIntegrationStatus()).readyMeetTabs, 0);
  await markMeetBridgeReady({ tabId: 1, documentId: "old-document" });
  const addressed = [];
  h.chrome.tabs.sendMessage = async (tabId, message, options) => {
    assert.equal(tabId, 1); assert.equal(message.kind, "GET_MEET_BRIDGE_STATUS");
    addressed.push(options.documentId);
    return { ok: true, bridgeStatus: { version: 1, ready: true } };
  };
  assert.equal((await getMeetIntegrationStatus()).readyMeetTabs, 1);
  assert.deepEqual(addressed, ["old-document"]);
  h.chrome.tabs.sendMessage = async (_id, _message, options) => {
    if (options.documentId !== "new-document") throw new Error("Replaced document");
    return { ok: true, bridgeStatus: { version: 1, ready: true } };
  };
  const stale = await getMeetIntegrationStatus();
  assert.equal(stale.readyMeetTabs, 0); assert.equal(stale.reloadRequired, true);
  await markMeetBridgeReady({ tabId: 1, documentId: "new-document" });
  assert.equal((await getMeetIntegrationStatus()).readyMeetTabs, 1);
  h.revoke();
  assert.equal((await getMeetIntegrationStatus()).readyMeetTabs, 0);
  await forgetMeetBridge(1);
  assert.deepEqual(h.session["perde.integrations.meet.documents"], []);
});

test("unavailable or malformed Meet probes do not produce a ready status", async () => {
  const h = setup();
  h.chrome.tabs.query = async () => [{ id: 1 }];
  await markMeetBridgeReady({ tabId: 1, documentId: "current" });
  for (const reply of [undefined, { ok: false }, { ok: true, bridgeStatus: { version: 1, ready: false } },
    { ok: true, bridgeStatus: { version: 0, ready: true } },
    { ok: true, bridgeStatus: { version: 1, ready: "true" } }]) {
    h.chrome.tabs.sendMessage = async () => reply;
    const status = await getMeetIntegrationStatus();
    assert.equal(status.readyMeetTabs, 0); assert.equal(status.reloadRequired, true);
  }
});

test("concurrent Meet document registrations do not lose tabs or restore a forgotten record", async () => {
  const h = setup();
  await Promise.all(Array.from({ length: 5 }, (_, tabId) => markMeetBridgeReady({ tabId, documentId: "doc-" + tabId })));
  assert.equal(h.session["perde.integrations.meet.documents"].length, 5);
  await Promise.all([markMeetBridgeReady({ tabId: 2, documentId: "replaced" }), forgetMeetBridge(2)]);
  assert.equal(h.session["perde.integrations.meet.documents"].some(doc => doc.tabId === 2), false);
});
