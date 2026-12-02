import test from "node:test";
import assert from "node:assert/strict";
import { lockOnceForJoin, forgetJoinDocument } from "../dist/background/meet-join-once.js";
import { handleMeetingSignal } from "../dist/background/meeting-handler.js";
import { installChromeMock, lockedState, signal } from "./helpers/chrome-mock.mjs";

const document = { tabId: 1, documentId: "document-one" };
const episode = "12345678-1234-1234-1234-123456789012";

test("duplicate and concurrent joins lock once, including after a worker restart", async () => {
  installChromeMock();
  let locks = 0;
  const lock = async () => { locks++; return lockedState; };
  const results = await Promise.all(Array.from({ length: 5 }, () => lockOnceForJoin(document, episode, lock)));
  assert.equal(locks, 1);
  assert.equal(results.filter((result) => result !== null).length, 1);
  const restarted = await import(`../dist/background/meet-join-once.js?restart=${Date.now()}`);
  assert.equal(await restarted.lockOnceForJoin(document, episode, lock), null);
  assert.equal(locks, 1);
});

test("new episode, document and tab each can lock; closed tab metadata is removed", async () => {
  const { session } = installChromeMock();
  let locks = 0;
  const lock = async () => { locks++; return lockedState; };
  await lockOnceForJoin(document, episode, lock);
  await lockOnceForJoin(document, "another-episode", lock);
  await lockOnceForJoin({ ...document, documentId: "new-document" }, episode, lock);
  await lockOnceForJoin({ ...document, tabId: 2 }, episode, lock);
  assert.equal(locks, 4);
  await forgetJoinDocument(1);
  assert.equal(session["perde.meet.joinOnce.1"], undefined);
  assert.ok(session["perde.meet.joinOnce.2"]);
});

test("early lock requires both switches and permission; ordinary share is independent", async () => {
  const { local, chrome } = installChromeMock();
  let locks = 0;
  const operations = { lock: async () => { locks++; return lockedState; }, readState: async () => lockedState };
  assert.equal((await handleMeetingSignal(signal("meeting-joined"), operations, document)).ok, false);
  await handleMeetingSignal(signal(), operations);
  assert.equal(locks, 1);
  local["perde.integrations.meet.lockOnJoin"] = true;
  await handleMeetingSignal(signal("meeting-joined"), operations, document);
  assert.equal(locks, 2);
  // Simulate manual unlock, then a duplicate join: it must not restore the lock.
  operations.readState = async () => ({ ...lockedState, mode: "unlocked" });
  const duplicate = await handleMeetingSignal(signal("meeting-joined"), operations, document);
  assert.equal(duplicate.state.mode, "unlocked");
  assert.equal(locks, 2);
  chrome.permissions.contains = async () => false;
  assert.equal((await handleMeetingSignal({ ...signal("meeting-joined"), attemptId: "new-episode" }, operations, document)).ok, false);
  assert.equal(locks, 2);
});

test("unidentified documents cannot request early lock and failed writes do not consume a join", async () => {
  installChromeMock();
  const operations = { lock: async () => lockedState, readState: async () => lockedState };
  assert.equal((await handleMeetingSignal(signal("meeting-joined"), operations)).ok, false);
  await assert.rejects(lockOnceForJoin(document, episode, async () => { throw new Error("write failed"); }));
  assert.ok(await lockOnceForJoin(document, episode, async () => lockedState));
});
