import test from "node:test";
import assert from "node:assert/strict";
import { handleMeetingSignal } from "../dist/background/meeting-handler.js";
import { getMeetDiagnostics } from "../dist/background/meet-diagnostics.js";
import { recordMeetEvent } from "../dist/background/meet-integration.js";
import { installChromeMock, deferred, lockedState, signal } from "./helpers/chrome-mock.mjs";

function operations(calls) {
  return {
    async lock() { calls.push("persist-lock"); return lockedState; },
    async readState() { calls.push("read-state"); return lockedState; },
  };
}

test("delivery completes before diagnostics; UI APIs and slow session storage cannot delay the lock", { timeout: 1500 }, async () => {
  const { chrome, calls } = installChromeMock();
  const storageGate = deferred();
  const diagnosticsEntered = deferred();
  chrome.storage.session.get = async () => {
    calls.push("diagnostics");
    diagnosticsEntered.resolve();
    await storageGate.promise;
    return {};
  };
  const result = handleMeetingSignal(signal(), operations(calls));
  await diagnosticsEntered.promise;
  assert.ok(calls.includes("deliver:1") && calls.includes("deliver:2"));
  assert.ok(calls.indexOf("persist-lock") < calls.indexOf("deliver:1"));
  assert.ok(calls.indexOf("deliver:2") < calls.indexOf("diagnostics"));
  storageGate.resolve();
  assert.equal((await result).verification.verifiedTabs, 2);
});

test("permission is awaited, and persisted lock precedes tab delivery", { timeout: 1500 }, async () => {
  const { chrome, calls } = installChromeMock();
  const permissionGate = deferred();
  const persistGate = deferred();
  const lockEntered = deferred();
  chrome.permissions.contains = () => permissionGate.promise;
  const result = handleMeetingSignal(signal(), {
    ...operations(calls),
    async lock() { lockEntered.resolve(); return persistGate.promise; },
  });
  assert.equal(calls.includes("tabs.query"), false);
  permissionGate.resolve(true);
  await lockEntered.promise;
  assert.equal(calls.includes("tabs.query"), false);
  persistGate.resolve(lockedState);
  assert.equal((await result).ok, true);
});

test("revoking permission is checked on the next signal without cached authorization", async () => {
  const { chrome, calls } = installChromeMock();
  await handleMeetingSignal(signal(), operations(calls));
  calls.length = 0;
  chrome.permissions.contains = async () => false;
  assert.equal((await handleMeetingSignal(signal(), operations(calls))).ok, false);
  assert.equal(calls.includes("persist-lock"), false);
  assert.equal(calls.includes("tabs.query"), false);
});

test("disabled integration ignores a still-running old page bridge", async () => {
  const { local, calls } = installChromeMock();
  local["perde.integrations.meet.enabled"] = false;
  assert.equal((await handleMeetingSignal(signal(), operations(calls))).ok, false);
  assert.equal(calls.includes("persist-lock"), false);
});

test("cancel and end only observe state; started still applies a lock", async () => {
  const { calls } = installChromeMock();
  for (const type of ["capture-error", "capture-ended"]) {
    assert.equal((await handleMeetingSignal(signal(type), operations(calls))).state.mode, "locked");
  }
  assert.equal(calls.includes("persist-lock"), false);
  assert.equal(calls.includes("tabs.query"), false);
  await handleMeetingSignal(signal("capture-started"), operations(calls));
  assert.equal(calls.includes("persist-lock"), true);
});

test("diagnostic write failure does not turn successful protection into a failure", async () => {
  const { chrome, calls } = installChromeMock();
  chrome.storage.session.set = async () => { throw new Error("Storage unavailable"); };
  const result = await handleMeetingSignal(signal(), operations(calls));
  assert.equal(result.ok, true);
  assert.equal(result.verification.verifiedTabs, 2);
});

test("no WhatsApp tabs is explicitly recorded as no-tabs", async () => {
  const { chrome, calls } = installChromeMock();
  chrome.tabs.query = async () => [];
  await handleMeetingSignal(signal(), operations(calls));
  const records = (await getMeetDiagnostics()).records;
  assert.equal(records.at(-1).outcome, "no-tabs");
  assert.equal(records.at(-1).firstAckMs, undefined);
});

test("failed persistence produces no unlock/broadcast and records failure", async () => {
  const { calls } = installChromeMock();
  const result = await handleMeetingSignal(signal(), {
    ...operations(calls), async lock() { throw new Error("Disk error"); },
  });
  assert.equal(result.ok, false);
  assert.equal(calls.includes("tabs.query"), false);
  assert.equal((await getMeetDiagnostics()).records.at(-1).outcome, "failed");
});

test("a slow request cannot overwrite a newer cancel/end status", async () => {
  const { session } = installChromeMock();
  await recordMeetEvent("capture-ended", 2000);
  await recordMeetEvent("capture-requested", 1000);
  assert.equal(session["perde.integrations.meet.lastEvent"].type, "capture-ended");
});
