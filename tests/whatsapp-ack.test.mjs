import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("document acknowledges applied DOM state and rejects a delayed older unlock", async () => {
  const code = await readFile(new URL("../dist/content/whatsapp.js", import.meta.url), "utf8");
  let listener;
  let timestamp = 1000;
  class Element {
    dataset = {};
    attributes = {};
    style = {};
    isConnected = false;
    append(...children) { for (const child of children) child.isConnected = true; }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    matches() { return this.open === true; }
    showPopover() { this.open = true; }
    hidePopover() { this.open = false; }
    attachShadow() { return new Element(); }
  }
  const root = new Element();
  root.dataset.perdeDailyReady = "true"; // Daily script is tested separately.
  const body = new Element();
  vm.runInNewContext(code, {
    clearTimeout, setTimeout,
    window: { addEventListener() {} },
    document: { addEventListener() {}, documentElement: root, body, getElementById: () => null, createElement: () => new Element() },
    HTMLDivElement: Element,
    MutationObserver: class { observe() {} },
    crypto,
    Date: { now: () => timestamp++ },
    chrome: { runtime: { id: "test-extension", onMessage: { addListener: (handler) => { listener = handler; } },
      sendMessage: () => new Promise(() => {}) } },
  });
  assert.equal(root.dataset.perdeState, "booting");
  function apply(mode, revision) {
    let reply;
    listener({ kind: "APPLY_STATE", state: { schemaVersion: 1, mode, revision, updatedAt: 10 } }, { id: "test-extension" }, (value) => {
      reply = value;
      assert.equal(root.dataset.perdeState, value.mode);
      if (value.mode === "locked") assert.equal(body.attributes.inert, "");
    });
    return reply;
  }
  const locked = apply("locked", 2);
  assert.equal(locked.appliedAt, 1000);
  assert.ok(locked.documentToken);
  const outdated = apply("unlocked", 1);
  assert.equal(outdated.mode, "locked");
  assert.equal(outdated.revision, 2);
  assert.equal(outdated.appliedAt, locked.appliedAt);
  assert.equal(outdated.documentToken, locked.documentToken);
  const unlocked = apply("unlocked", 3);
  assert.equal(unlocked.mode, "unlocked");
  assert.equal(body.attributes.inert, undefined);
});
