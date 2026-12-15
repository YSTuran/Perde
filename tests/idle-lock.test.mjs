import test from "node:test";
import assert from "node:assert/strict";
import { IdleLock } from "../dist/background/idle-lock.js";
import { validIdleSettings } from "../dist/shared/idle.js";
import { presentationHarness } from "./helpers/presentation-mock.mjs";

function setup() {
  const local = {}, session = {};
  const area = values => ({
    async get(key) { return { [key]: values[key] }; },
    async set(entries) { Object.assign(values, structuredClone(entries)); },
    async remove(key) { delete values[key]; },
  });
  const h = { local, session, granted: true, state: "active", intervals: [], locks: 0, fail: false };
  globalThis.chrome = {
    storage: { local: area(local), session: area(session) },
    permissions: { async contains() { return h.granted; } },
    idle: { setDetectionInterval(seconds) { h.intervals.push(seconds); },
      async queryState() { return h.state; } },
  };
  h.create = () => new IdleLock(async () => {
    if (h.fail) throw new Error("Delivery failed");
    h.locks++;
  });
  return h;
}

test("idle settings default off and require a valid duration and permission", async () => {
  const h = setup(), lock = h.create();
  assert.deepEqual(await lock.get(), { enabled: false, minutes: 5 });
  assert.equal(h.intervals.length, 0);
  for (const value of [null, {}, { enabled: true, minutes: 2 }, { enabled: 1, minutes: 5 }])
    assert.equal(validIdleSettings(value), false);
  h.granted = false;
  await assert.rejects(lock.set({ enabled: true, minutes: 1 }));
  assert.deepEqual(await lock.get(), { enabled: false, minutes: 5 });
});

test("idle and locked each lock once per episode, active never unlocks", async () => {
  const h = setup(), lock = h.create();
  await lock.set({ enabled: true, minutes: 1 });
  assert.equal(h.intervals.at(-1), 60);
  await Promise.all([lock.changed("idle"), lock.changed("locked")]);
  assert.equal(h.locks, 1);
  h.state = "idle";
  const restarted = h.create();
  await restarted.reconcile();
  assert.equal(h.locks, 1, "worker restart preserves the episode");
  await restarted.changed("active");
  assert.equal(h.locks, 1, "active performs no unlock or lock");
  await restarted.changed("locked");
  assert.equal(h.locks, 2);
  h.granted = false;
  assert.deepEqual(await restarted.reconcile(), { enabled: false, minutes: 1 });
  await restarted.changed("idle");
  assert.equal(h.locks, 2);
});

test("enabling while idle locks immediately and failed delivery can retry", async () => {
  const h = setup(), lock = h.create();
  h.state = "idle"; h.fail = true;
  await assert.rejects(lock.set({ enabled: true, minutes: 15 }));
  h.fail = false;
  assert.deepEqual(await lock.get(), { enabled: false, minutes: 5 });
  await lock.set({ enabled: true, minutes: 15 });
  assert.equal(h.locks, 1);
  assert.equal(h.intervals.at(-1), 900);
  await lock.set({ enabled: false, minutes: 15 });
  await lock.changed("locked");
  assert.equal(h.locks, 1);
});

test("worker routes idle locking through the full protection and never unlocks on activity", async () => {
  const h = presentationHarness();
  let state = "active", changed;
  h.chrome.idle = {
    setDetectionInterval() {},
    async queryState() { return state; },
    onStateChanged: { addListener(fn) { changed = fn; }, removeListener() {} },
  };
  await import("../dist/background/service-worker.js?idle-test");
  const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
  const send = (message, sender = popup) => new Promise(resolve => h.events.message(message, sender, resolve));
  assert.equal((await send({ kind: "SET_IDLE_SETTINGS", settings: { enabled: true, minutes: 5 } },
    { id: "extension", tab: { id: 1 } })).ok, false);
  assert.equal((await send({ kind: "SET_IDLE_SETTINGS", settings: { enabled: true, minutes: 5 } })).ok, true);
  state = "locked"; changed("locked");
  await send({ kind: "GET_IDLE_SETTINGS" });
  assert.equal(h.local["perde.protectionState"].mode, "locked");
  assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
  state = "active"; changed("active");
  await send({ kind: "GET_IDLE_SETTINGS" });
  assert.equal(h.local["perde.protectionState"].mode, "locked");
});
