import test from "node:test";
import assert from "node:assert/strict";
import { ProtectionStore, PROTECTION_KEY as KEY } from "../dist/background/protection-store.js";
import { isProtectionState } from "../dist/shared/state.js";
import { PresentationController, PRESENTATION_KEY } from "../dist/background/presentation.js";
import { presentationHarness } from "./helpers/presentation-mock.mjs";
import { deferred } from "./helpers/chrome-mock.mjs";

test("only a missing initial record defaults to unlocked; malformed records recover locked", async () => {
  const h = presentationHarness(), store = new ProtectionStore();
  assert.equal((await store.read()).mode, "unlocked");
  assert.equal(h.local[KEY].mode, "unlocked");
  assert.equal((await store.read()).mode, "unlocked");
  const malformed = [null, false, "locked", [], {}, { mode: "unlocked" },
    { schemaVersion: 2, mode: "unlocked", revision: 6, updatedAt: 1 },
    { schemaVersion: 1, mode: "unlocked", revision: 8, updatedAt: -1 },
    { schemaVersion: 1, mode: "unlocked", revision: -3, updatedAt: 1 },
    { schemaVersion: 1, mode: "unlocked", revision: Number.MAX_SAFE_INTEGER + 1, updatedAt: 1 }];
  for (const value of malformed) {
    const h = presentationHarness(), store = new ProtectionStore();
    h.local[KEY] = value;
    const recovered = await store.read();
    assert.equal(recovered.mode, "locked", JSON.stringify(value));
    assert.equal(isProtectionState(recovered), true);
    assert.deepEqual(h.local[KEY], recovered);
    assert.equal((await new ProtectionStore().read()).mode, "locked");
  }
});

test("repair preserves revision ordering and invalidates any old approved quote", async () => {
  const h = presentationHarness(), store = new ProtectionStore();
  h.local[KEY] = { schemaVersion: 1, mode: "unlocked", revision: 100, updatedAt: 1 };
  await store.read();
  h.local[KEY] = { schemaVersion: 1, mode: "broken", revision: 2, updatedAt: 1 };
  const recovered = await store.read();
  assert.equal(recovered.revision, 101);
  h.session[PRESENTATION_KEY] = { phase: "showing", id: "old", text: "Old approved text", targetTabId: 1,
    documentToken: "document-1", revision: 100, expiresAt: Date.now() + 60000 };
  const presentation = new PresentationController({ readState: () => store.read(), transition: (...args) => store.transition(...args) });
  await presentation.deliver(recovered);
  assert.ok(h.deliveries.every(message => !message.approvedMessage));
  assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
  const unlocked = await store.transition("unlocked");
  assert.equal(unlocked.mode, "unlocked");
  assert.equal(unlocked.revision, 102);
  assert.equal((await new ProtectionStore().read()).mode, "unlocked");
});

test("deleting a previously read record never silently resets this worker to unlocked", async () => {
  const h = presentationHarness(), store = new ProtectionStore();
  const locked = await store.transition("locked");
  delete h.local[KEY];
  const recovered = await store.read();
  assert.equal(recovered.mode, "locked");
  assert.ok(recovered.revision > locked.revision);
});

test("repair and initialization cannot overwrite a concurrently requested lock or explicit unlock", async () => {
  for (const corrupt of [false, true]) {
    const h = presentationHarness(), store = new ProtectionStore(), gate = deferred(), entered = deferred();
    if (corrupt) h.local[KEY] = { mode: "invalid" };
    const original = h.chrome.storage.local.set;
    let block = true;
    h.chrome.storage.local.set = async value => {
      if (block) { block = false; entered.resolve(); await gate.promise; }
      return original(value);
    };
    const read = store.read();
    await entered.promise;
    const change = store.transition(corrupt ? "unlocked" : "locked");
    gate.resolve();
    await read; const changed = await change;
    assert.equal(h.local[KEY].mode, corrupt ? "unlocked" : "locked");
    assert.deepEqual(h.local[KEY], changed);
  }
});

test("read/repair failures reject instead of inventing an unlocked state; recovery can be retried", async () => {
  const h = presentationHarness(), store = new ProtectionStore();
  h.local[KEY] = { mode: "invalid" };
  const original = h.chrome.storage.local.set;
  h.chrome.storage.local.set = async () => { throw new Error("Write denied"); };
  await assert.rejects(store.read(), /Write denied/);
  h.chrome.storage.local.set = original;
  assert.equal((await store.read()).mode, "locked");
  h.chrome.storage.local.get = async () => { throw new Error("Read denied"); };
  await assert.rejects(store.read(), /Read denied/);
});

test("revision exhaustion fails closed instead of persisting an unsafe number", async () => {
  const h = presentationHarness(), store = new ProtectionStore();
  h.local[KEY] = { schemaVersion: 1, mode: "locked", revision: Number.MAX_SAFE_INTEGER, updatedAt: 1 };
  await assert.rejects(store.transition("unlocked"), /revizyonu/);
  assert.equal(h.local[KEY].mode, "locked");
  assert.equal(isProtectionState(h.local[KEY]), true);
});
