import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness, eventSignal } from "./helpers/presentation-mock.mjs";
const KEY = "perde.protectionState", MESSAGE = "perde.presentation.message.v1";
const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
const whatsapp = { id: "extension", tab: { id: 1, url: "https://web.whatsapp.com/" },
  url: "https://web.whatsapp.com/", frameId: 0, documentId: "whatsapp" };
const meet = { id: "extension", tab: { id: 9, url: "https://meet.google.com/abc-defg-hij" },
  url: "https://meet.google.com/abc-defg-hij", frameId: 0, documentId: "meet-current", documentLifecycle: "active" };
const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
let serial = 0;
async function setup() {
  const h = presentationHarness();
  await import("../dist/background/service-worker.js?p2=" + ++serial); await flush();
  h.send = (message, sender = popup) => new Promise(resolve => h.events.message(message, sender, resolve));
  h.preview = () => h.send({ kind: "PREVIEW_PRESENTATION", tabId: 1, documentToken: "document-1", text: "Draft to keep" });
  return h;
}

test("new WhatsApp documents get a locked state for corrupt storage; only the popup can recover by unlocking", async () => {
  const h = await setup();
  h.local[KEY] = { schemaVersion: 1, mode: "invalid", revision: 20, updatedAt: 1 };
  const reply = await h.send({ kind: "GET_STATE" }, whatsapp);
  assert.equal(reply.ok, true); assert.equal(reply.state.mode, "locked");
  assert.equal(reply.state.revision, 21);
  assert.equal((await h.send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" }, whatsapp)).ok, false);
  const unlock = await h.send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" });
  assert.equal(unlock.ok, true); assert.equal(unlock.state.mode, "unlocked");
  assert.equal(h.local[KEY].revision, 22);
});

test("Meet registration requires an enabled integration and an active, identified main Meet document", async () => {
  const h = await setup(), request = { kind: "MEET_BRIDGE_READY" };
  assert.equal((await h.send(request, meet)).ok, false);
  h.local["perde.integrations.meet.enabled"] = true;
  for (const override of [{ id: "foreign" }, { documentId: "" }, { documentId: undefined }, { frameId: 1 },
    { documentLifecycle: "cached" }, { url: "https://evil.test" }, { tab: { id: 9, url: "https://evil.test" } }])
    assert.equal((await h.send(request, { ...meet, ...override })).ok, false);
  assert.equal((await h.send(request, meet)).bridgeRegistered, true);
  assert.deepEqual(h.session["perde.integrations.meet.documents"], [{ tabId: 9, documentId: "meet-current" }]);
  h.chrome.permissions.contains = async () => false;
  assert.equal((await h.send(request, meet)).ok, false);
});

test("unrelated tab reloads/closures preserve preview and approved content; target changes still clear", async () => {
  for (const showing of [false, true]) for (const closed of [false, true]) {
    const h = await setup(), preview = await h.preview();
    if (showing) assert.equal((await h.send({ kind: "APPROVE_PRESENTATION", previewId: preview.presentation.previewId })).ok, true);
    const id = h.session[MESSAGE].id, revision = h.local[KEY]?.revision;
    h.notifications.length = 0;
    if (closed) h.events.removed(999); else h.events.updated(999, { status: "loading" });
    await flush();
    assert.equal(h.session[MESSAGE].id, id);
    assert.equal(h.local[KEY]?.revision, revision);
    assert.equal(h.notifications.some(message => message.invalidateDraft), false);
    assert.equal(h.notifications.some(message => message.changedTabId === 999), true);
    if (closed) h.events.removed(1); else h.events.updated(1, { status: "loading" });
    await flush();
    assert.equal(h.session[MESSAGE], undefined);
    assert.equal(h.notifications.some(message => message.invalidateDraft === true && message.changedTabId === 1), true);
    if (showing) assert.equal(h.docs.get(1).approvedMessageId, null);
  }
});

test("closing an active presentation source still retires the approved quote without unlocking", async () => {
  const h = await setup(), preview = await h.preview();
  await h.send({ kind: "APPROVE_PRESENTATION", previewId: preview.presentation.previewId });
  h.local["perde.integrations.meet.enabled"] = true;
  await h.send({ kind: "MEETING_SIGNAL", signal: eventSignal("capture-requested", "source-12345678", "meet") }, meet);
  h.notifications.length = 0;
  h.events.removed(9); await flush();
  assert.equal(h.session[MESSAGE], undefined);
  assert.equal(h.local[KEY].mode, "locked");
  assert.equal(h.notifications.some(message => message.invalidateDraft === true), true);
});
