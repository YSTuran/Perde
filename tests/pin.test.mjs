import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness } from "./helpers/presentation-mock.mjs";

const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
const setupPin = { kind: "ENABLE_PIN", pin: "012345", recovery: "b9a3".repeat(8) };
const unlock = { kind: "SET_PROTECTION_MODE", mode: "unlocked" };
const lock = { kind: "SET_PROTECTION_MODE", mode: "locked" };
const key = "perde.localPin";
let worker = 0;
async function setup() {
  const h = presentationHarness();
  await import("../dist/background/service-worker.js?pin=" + ++worker);
  h.send = (message, sender = popup) => new Promise(resolve => h.events.message(message, sender, resolve));
  await h.send(lock);
  return h;
}

test("PIN is opt-in, including for installations with an existing curtain", async () => {
  const h = await setup();
  assert.deepEqual(await h.send({ kind: "GET_PIN_STATUS" }), { ok: true, pinEnabled: false });
  assert.equal((await h.send(unlock)).state.mode, "unlocked");
  assert.equal(h.local[key], undefined);
});

test("only the popup can manage PINs or submit an unlock", async () => {
  const h = await setup();
  const url = "https://web.whatsapp.com/";
  const sender = { id: "extension", tab: { id: 1, url }, frameId: 0, url };
  for (const message of [setupPin, { kind: "GET_PIN_STATUS" }, { kind: "DISABLE_PIN", pin: setupPin.pin },
    { kind: "RECOVER_PIN", recovery: setupPin.recovery }, { ...unlock, pin: setupPin.pin }]) {
    assert.equal((await h.send(message, sender)).ok, false);
  }
  assert.equal((await h.send({ ...setupPin, pin: "123" })).ok, false);
  assert.equal(h.local[key], undefined);
});

test("wrong or missing PIN preserves the curtain, and the retry delay survives worker restart", async () => {
  const h = await setup();
  assert.deepEqual(await h.send(setupPin), { ok: true, pinEnabled: true });
  assert.equal((await h.send(setupPin)).ok, false);
  const stored = JSON.stringify(h.local);
  assert.ok(!stored.includes(setupPin.pin) && !stored.includes(setupPin.recovery));
  assert.equal((await h.send(unlock)).pinRequired, true);
  assert.equal((await h.send({ ...unlock, pin: "111111" })).ok, false);
  await import("../dist/background/service-worker.js?pin=" + ++worker);
  assert.match((await h.send({ ...unlock, pin: setupPin.pin })).error, /bekleyin/);
  assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
  h.local[key].retryAt = Date.now() - 1;
  assert.equal((await h.send({ ...unlock, pin: setupPin.pin })).state.mode, "unlocked");
  assert.equal(h.local[key].failures, 0);
});

test("removing or recovering the PIN authenticates and preserves the lock and other local settings", async () => {
  for (const recovery of [false, true]) {
    const h = await setup();
    await h.send(setupPin);
    const { [key]: ignored, ...otherSettings } = structuredClone(h.local);
    const good = recovery ? { kind: "RECOVER_PIN", recovery: setupPin.recovery } : { kind: "DISABLE_PIN", pin: setupPin.pin };
    const bad = recovery ? { ...good, recovery: "0".repeat(32) } : { ...good, pin: "000000" };
    assert.equal((await h.send(bad)).ok, false);
    assert.ok(h.local[key]);
    h.local[key].retryAt = 0;
    assert.deepEqual(await h.send(good), { ok: true, pinEnabled: false });
    assert.deepEqual(h.local, otherSettings);
    assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
    assert.equal((await h.send(unlock)).state.mode, "unlocked");
  }
});

test("an emergency lock proceeds while PIN storage is pending and cancels the older unlock", async () => {
  const h = await setup();
  await h.send(setupPin);
  let entered, release;
  const pending = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const get = h.chrome.storage.local.get;
  h.chrome.storage.local.get = async name => {
    if (name === key) { entered(); await gate; }
    return get(name);
  };
  const revision = h.local["perde.protectionState"].revision;
  const delayed = h.send({ ...unlock, pin: setupPin.pin, expectedRevision: revision });
  await pending;
  try { assert.ok((await h.send(lock)).state.revision > revision); }
  finally { release(); }
  assert.equal((await delayed).ok, false);
  assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
});

test("malformed PIN records and unavailable storage keep the curtain closed", async () => {
  const h = await setup();
  h.local[key] = { version: 1 };
  assert.equal((await h.send(unlock)).ok, false);
  const get = h.chrome.storage.local.get;
  h.chrome.storage.local.get = async name => {
    if (name === key) throw new Error("storage unavailable");
    return get(name);
  };
  assert.equal((await h.send(unlock)).ok, false);
  assert.equal((await h.send(lock)).state.mode, "locked");
});
