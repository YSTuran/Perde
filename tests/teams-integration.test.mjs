import test from "node:test";
import assert from "node:assert/strict";
import { installChromeMock, lockedState, signal } from "./helpers/chrome-mock.mjs";
import { isTeamsPageUrl, isTrustedTeamsContentScript, TEAMS_ORIGIN_PATTERNS } from "../dist/shared/teams.js";
import { getTeamsIntegrationStatus, setTeamsIntegrationEnabled, setTeamsJoinLockEnabled,
  markTeamsBridgeReady, forgetTeamsBridge, reconcileTeamsIntegration } from "../dist/background/teams-integration.js";
import { handleMeetingSignal } from "../dist/background/meeting-handler.js";
import { getMeetDiagnostics } from "../dist/background/meet-diagnostics.js";
import { getTeamsDiagnostics, clearTeamsDiagnostics } from "../dist/background/teams-diagnostics.js";
import { lockOnceForJoin } from "../dist/background/meet-join-once.js";

function setup() {
  const h = installChromeMock(), scripts = new Map();
  let permitted = true;
  h.chrome.runtime = { id: "test-extension" };
  h.chrome.permissions.contains = async ({ origins }) => origins.some((origin) => TEAMS_ORIGIN_PATTERNS.includes(origin)) ? permitted : true;
  h.chrome.scripting = {
    async getRegisteredContentScripts({ ids }) { return [...scripts.values()].filter((s) => ids.includes(s.id)); },
    async registerContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async updateContentScripts(values) { for (const s of values) scripts.set(s.id, s); },
    async unregisterContentScripts({ ids }) { for (const id of ids) scripts.delete(id); },
  };
  h.chrome.tabs.query = async () => [];
  return { ...h, scripts, revoke() { permitted = false; } };
}

test("Teams URL and sender checks accept exact web hosts and reject foreign parents or inactive documents", () => {
  const h = setup();
  for (const origin of TEAMS_ORIGIN_PATTERNS.map((pattern) => pattern.slice(0, -2))) {
    for (const path of ["/", "/v2/", "/_#/meetup-join/synthetic", "/l/meetup-join/synthetic"])
      assert.equal(isTeamsPageUrl(origin + path), true);
  }
  for (const url of ["https://teams.microsoft.com.evil.test/", "https://evilteams.live.com/", "http://teams.microsoft.com/",
    "https://teams.cloud.microsoft:444/", "https://outlook.office.com/", "https://sub.teams.microsoft.com/",
    "https://name@teams.live.com/", undefined, "not a url"])
    assert.equal(isTeamsPageUrl(url), false);
  const sender = { id: h.chrome.runtime.id, tab: { id: 1, url: "https://teams.microsoft.com/" },
    url: "https://teams.cloud.microsoft/v2/", frameId: 2, documentId: "current", documentLifecycle: "active" };
  assert.equal(isTrustedTeamsContentScript(sender), true);
  for (const override of [{ id: "foreign" }, { tab: { id: 1, url: "https://evil.test/" } },
    { frameId: -1 }, { frameId: undefined }, { documentId: undefined }, { documentId: "" },
    { documentLifecycle: "prerender" }, { url: "https://app.zoom.us/wc/123" }])
    assert.equal(isTrustedTeamsContentScript({ ...sender, ...override }), false);
});

test("Teams is opt-in and independently registers early scripts; disabling or revocation never unlocks", async () => {
  const h = setup();
  h.local["perde.integrations.zoom.enabled"] = true;
  assert.equal((await getTeamsIntegrationStatus()).enabled, false);
  assert.equal((await getTeamsIntegrationStatus()).lockOnJoin, false);
  await assert.rejects(setTeamsJoinLockEnabled(true));
  await setTeamsIntegrationEnabled(true);
  await setTeamsJoinLockEnabled(true);
  assert.equal(h.scripts.size, 2);
  for (const script of h.scripts.values()) {
    assert.equal(script.runAt, "document_start");
    assert.equal(script.allFrames, true);
    assert.deepEqual(script.matches, TEAMS_ORIGIN_PATTERNS);
  }
  const disabled = await setTeamsIntegrationEnabled(false);
  assert.equal(disabled.lockOnJoin, true);
  assert.equal(h.local["perde.integrations.meet.enabled"], true);
  assert.equal(h.local["perde.integrations.zoom.enabled"], true);
  assert.equal(h.local["perde.protectionState"], undefined);
  assert.equal(h.scripts.size, 0);
  await setTeamsIntegrationEnabled(true);
  h.revoke();
  await reconcileTeamsIntegration();
  assert.equal(h.local["perde.integrations.teams.enabled"], false);
  assert.equal(h.local["perde.integrations.teams.lockOnJoin"], true);
  assert.equal(h.scripts.size, 0);
});

test("Teams probes exact documents, supports child frames, and rejects stale document readiness", async () => {
  const h = setup();
  await setTeamsIntegrationEnabled(true); await setTeamsJoinLockEnabled(true);
  h.chrome.tabs.query = async () => [{ id: 1 }];
  await markTeamsBridgeReady({ tabId: 1, frameId: 0, documentId: "shell" });
  await markTeamsBridgeReady({ tabId: 1, frameId: 4, documentId: "meeting" });
  const addressed = [];
  h.chrome.tabs.sendMessage = async (_id, message, options) => {
    addressed.push(options.documentId);
    if (message.kind === "GET_TEAMS_BRIDGE_STATUS") return { ok: true, bridgeStatus: { version: 1, ready: true } };
    return { ok: true, joinStatus: { version: 1, presence: options.documentId === "shell" ? "outside" : "joined", lock: "applied" } };
  };
  const result = await getTeamsIntegrationStatus();
  assert.equal(result.readyTeamsTabs, 1);
  assert.equal(result.childFrames, 1);
  assert.equal(result.joinDetection.joinedTabs, 1);
  assert.deepEqual(new Set(addressed), new Set(["shell", "meeting"]));
  h.chrome.tabs.sendMessage = async () => { throw new Error("Document no longer exists"); };
  const stale = await getTeamsIntegrationStatus();
  assert.equal(stale.readyTeamsTabs, 0);
  assert.equal(stale.reloadRequired, true);
  assert.equal(stale.joinDetection.unavailableTabs, 1);
  await forgetTeamsBridge(1);
  assert.deepEqual(h.session["perde.integrations.teams.documents"], []);
});

test("Teams lock signals use their own settings and diagnostics; mixed-platform end never unlocks", async () => {
  const h = installChromeMock();
  const teams = (type = "capture-requested") => ({ ...signal(type), platform: "teams" });
  let locks = 0;
  const operations = { lock: async () => { locks++; return lockedState; }, readState: async () => lockedState };
  assert.equal((await handleMeetingSignal(teams(), operations)).ok, false);
  h.local["perde.integrations.teams.enabled"] = true;
  const result = await handleMeetingSignal(teams(), operations, { tabId: 8, frameId: 3, documentId: "teams" });
  assert.equal(result.verification.verifiedTabs, 2);
  assert.equal(locks, 1);
  await handleMeetingSignal(teams("capture-ended"), operations);
  await handleMeetingSignal(signal("capture-error"), operations);
  assert.equal(locks, 1);
  assert.equal((await getTeamsDiagnostics()).records.length, 2);
  assert.equal((await getMeetDiagnostics()).records.length, 1);
  assert.equal((await getTeamsDiagnostics()).records[0].sourceFrame, "child");
  await clearTeamsDiagnostics();
  assert.equal((await getTeamsDiagnostics()).records.length, 0);
  assert.equal((await getMeetDiagnostics()).records.length, 1);
});

test("Teams join locks once per document/frame and keeps manual unlock, separate from Meet", async () => {
  const h = installChromeMock();
  h.local["perde.integrations.teams.enabled"] = true;
  const doc = { tabId: 8, documentId: "teams", frameId: 2 };
  const join = { ...signal("meeting-joined"), platform: "teams" };
  let locks = 0;
  const operations = { lock: async () => { locks++; return lockedState; }, readState: async () => ({ ...lockedState, mode: "unlocked" }) };
  assert.equal((await handleMeetingSignal(join, operations, doc)).ok, false);
  h.local["perde.integrations.teams.lockOnJoin"] = true;
  await handleMeetingSignal(join, operations, doc);
  assert.equal(locks, 1);
  assert.equal((await handleMeetingSignal(join, operations, doc)).state.mode, "unlocked");
  assert.equal(locks, 1);
  const restart = await import("../dist/background/meet-join-once.js?teams-restart");
  assert.equal(await restart.lockOnceForJoin(doc, join.attemptId, operations.lock, "teams"), null);
  await lockOnceForJoin({ ...doc, frameId: 3 }, join.attemptId, operations.lock, "teams");
  await lockOnceForJoin(doc, join.attemptId, operations.lock, "meet");
  await lockOnceForJoin(doc, join.attemptId, operations.lock, "zoom");
  assert.equal(locks, 4);
});
