import test from "node:test";
import assert from "node:assert/strict";
import { deliverProtectionState } from "../dist/background/lock-delivery.js";
import { installChromeMock, acknowledgement, lockedState } from "./helpers/chrome-mock.mjs";

test("a hanging tab cannot block others or turn partial protection into success", { timeout: 1500 }, async () => {
  const { chrome, calls } = installChromeMock();
  chrome.tabs.sendMessage = async (id) => {
    calls.push(`sent:${id}`);
    if (id === 1) return new Promise(() => {});
    return acknowledgement(lockedState, id);
  };
  const result = await deliverProtectionState(lockedState, 20);
  assert.deepEqual(calls.slice(-2), ["sent:1", "sent:2"]);
  assert.deepEqual(result.verification, { totalTabs: 2, verifiedTabs: 1, failedTabIds: [1] });
  assert.ok(result.timing.firstAckMs < result.timing.deliveryMs);
});

test("wrong revision/mode, old protocol and discarded tabs are not verified", async () => {
  const { chrome } = installChromeMock();
  chrome.tabs.query = async () => [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4, discarded: true }, { id: 5 }];
  chrome.tabs.sendMessage = async (id) => {
    if (id === 1) return acknowledgement({ ...lockedState, revision: 2 });
    if (id === 2) return acknowledgement({ ...lockedState, mode: "unlocked" });
    if (id === 3) return { applied: true, revision: 3 };
    if (id === 4) throw new Error("Discarded tab should not be messaged");
    return acknowledgement(lockedState, id);
  };
  const result = await deliverProtectionState(lockedState);
  assert.equal(result.verification.verifiedTabs, 1);
  assert.deepEqual(result.verification.failedTabIds, [1, 2, 3, 4]);
});

test("DOM timestamps and acknowledgement timing are distinct and omitted with no tabs", async () => {
  const { chrome } = installChromeMock();
  const delivered = await deliverProtectionState(lockedState);
  assert.equal(delivered.verification.verifiedTabs, 2);
  assert.ok(delivered.timing.lastDomAppliedAt > 0);
  assert.ok(delivered.timing.lastAckMs >= delivered.timing.firstAckMs);
  chrome.tabs.query = async () => [];
  const empty = await deliverProtectionState(lockedState);
  assert.equal(empty.timing.lastDomAppliedAt, undefined);
  assert.equal(empty.timing.lastAckMs, undefined);
});
