import test from "node:test";
import assert from "node:assert/strict";
import { PresentationController, PRESENTATION_KEY, PRESENTATION_ALARM } from "../dist/background/presentation.js";
import { handleMeetingSignal } from "../dist/background/meeting-handler.js";
import { presentationHarness, eventSignal, meetingDoc } from "./helpers/presentation-mock.mjs";

function setup() {
  const h = presentationHarness();
  h.controller = new PresentationController(h.operations);
  h.chrome.storage.local.set({ "perde.integrations.teams.enabled": true, "perde.integrations.teams.lockOnJoin": true });
  h.sendSignal = (type, attemptId, platform) => handleMeetingSignal(eventSignal(type, attemptId, platform), {
    lock: () => h.operations.transition("locked"), readState: h.operations.readState,
    beforeSignal: (signal, doc) => h.controller.onSignal(signal, doc),
    deliver: (state) => h.controller.deliver(state),
  }, meetingDoc);
  return h;
}
async function show(h, text = "<b>Onaylanan metin 🙂</b>") {
  const preview = await h.controller.preview(1, "document-1", text);
  return h.controller.approve(preview.previewId);
}

test("preview does not lock or show; approval verifies all curtains then sends text only to its target", async () => {
  const h = setup(), text = "<b>Onaylanan metin 🙂</b>";
  const preview = await h.controller.preview(1, "document-1", text);
  assert.equal(h.deliveries.length, 0);
  assert.equal((await h.operations.readState()).mode, "unlocked");
  const reply = await h.controller.approve(preview.previewId);
  assert.equal(reply.presentation.phase, "showing");
  assert.equal(reply.verification.verifiedTabs, 2);
  assert.equal(h.deliveries.length, 4);
  assert.ok(h.deliveries.slice(0, 2).every((d) => !d.approvedMessage));
  assert.ok(h.deliveries.filter((d) => d.tabId === 2).every((d) => !d.approvedMessage));
  assert.equal(h.deliveries[2].approvedMessage.text, text);
  assert.equal(JSON.stringify(h.local).includes(text), false);
  assert.equal(JSON.stringify(h.notifications).includes(text), false);
  assert.equal(JSON.stringify(await h.controller.status()).includes(text), false);
  assert.equal(h.session[PRESENTATION_KEY].text, text);
  assert.ok(h.alarms.has(PRESENTATION_ALARM));
});

test("selection reads only the requested document; invalid or overlong text is rejected without truncating", async () => {
  const h = setup();
  assert.equal(await h.controller.selection(1, "document-1"), h.source.selection);
  await assert.rejects(h.controller.selection(1, "replaced"));
  for (const text of ["", "  ", "a".repeat(1001), { text: "bad" }]) {
    await assert.rejects(h.controller.preview(1, "document-1", text));
  }
  assert.equal(h.session[PRESENTATION_KEY], undefined);
});

test("a lost curtain acknowledgement refuses approval and preserves the locked state", async () => {
  const h = setup();
  const preview = await h.controller.preview(1, "document-1", "sample");
  h.source.failTab = 2;
  await assert.rejects(h.controller.approve(preview.previewId), /doğrulamadı/);
  assert.equal(h.session[PRESENTATION_KEY], undefined);
  assert.equal((await h.operations.readState()).mode, "locked");
  assert.ok(h.deliveries.every((d) => !d.approvedMessage));
});

test("target replacement before approval requires a fresh preview; late replacement cannot verify old content", async () => {
  const h = setup();
  let preview = await h.controller.preview(1, "document-1", "sample");
  h.docs.get(1).documentToken = "replacement";
  await assert.rejects(h.controller.approve(preview.previewId), /değişti/);
  preview = await h.controller.preview(1, "replacement", "sample");
  h.source.afterApply = async (id, message) => {
    if (id === 1 && message.approvedMessage) h.docs.get(1).documentToken = "newer-document";
  };
  await assert.rejects(h.controller.approve(preview.previewId), /doğrulanamadı/);
  assert.equal(h.session[PRESENTATION_KEY], undefined);
  assert.equal(h.docs.get(1).approvedMessageId, null);
});

test("first capture preserves the approved snapshot, a second attempt retires it, and ended never unlocks", async () => {
  const h = setup();
  await show(h);
  const id = h.session[PRESENTATION_KEY].id;
  await h.sendSignal("capture-requested", "first-12345678");
  await h.sendSignal("capture-started", "first-12345678");
  assert.equal(h.session[PRESENTATION_KEY].id, id);
  assert.equal((await h.controller.status()).captureBusy, true);
  await assert.rejects(h.controller.preview(1, "document-1", "another"), /Paylaşım/);
  await assert.rejects(h.controller.selection(1, "document-1"), /Paylaşım/);
  await h.sendSignal("capture-requested", "second-12345678");
  assert.equal(h.session[PRESENTATION_KEY], undefined);
  assert.equal(h.docs.get(1).approvedMessageId, null);
  await h.sendSignal("capture-ended", "first-12345678");
  assert.equal((await h.controller.status()).captureBusy, true);
  await h.sendSignal("capture-error", "second-12345678");
  assert.equal((await h.controller.status()).captureBusy, false);
  assert.equal((await h.operations.readState()).mode, "locked");
});

test("capture during preview invalidates the ticket; end and error remove approved text", async () => {
  const h = setup();
  const preview = await h.controller.preview(1, "document-1", "draft");
  await h.sendSignal("capture-requested");
  await assert.rejects(h.controller.approve(preview.previewId));
  await h.sendSignal("capture-error");
  await show(h);
  await h.sendSignal("capture-requested");
  await h.sendSignal("capture-ended");
  assert.equal(h.docs.get(1).approvedMessageId, null);
  assert.equal((await h.operations.readState()).mode, "locked");
  await show(h);
  await h.sendSignal("capture-error");
  assert.equal(h.session[PRESENTATION_KEY], undefined);
});

test("clear, target navigation and source closure remove text but keep the curtain", async () => {
  for (const action of ["clear", "target", "source"]) {
    const h = setup(); await show(h);
    if (action === "clear") await h.controller.clear();
    if (action === "target") await h.controller.tabChanged(1);
    if (action === "source") {
      await h.sendSignal("capture-requested");
      await h.controller.tabChanged(meetingDoc.tabId);
    }
    assert.equal(h.session[PRESENTATION_KEY], undefined);
    assert.equal(h.docs.get(1).approvedMessageId, null);
    assert.equal((await h.operations.readState()).mode, "locked");
  }
});

test("worker reconstruction retains only session data; expired and restarted browser sessions cannot replay", async () => {
  const h = setup(); await show(h);
  const restarted = new PresentationController(h.operations);
  assert.equal((await restarted.status()).phase, "showing");
  h.session[PRESENTATION_KEY].expiresAt = Date.now() - 1;
  await restarted.expire();
  assert.equal(h.session[PRESENTATION_KEY], undefined);
  assert.equal(h.docs.get(1).approvedMessageId, null);
  assert.equal((await h.operations.readState()).mode, "locked");
  assert.equal(h.alarms.size, 0);
  const newBrowser = new PresentationController(h.operations);
  assert.equal((await newBrowser.status()).phase, "empty");
});

test("an unresponsive showing target is not reported as verified", async () => {
  const h = setup(); await show(h);
  h.source.failTab = 1;
  const status = await h.controller.status();
  assert.equal(status.phase, "empty");
  assert.equal(status.unverified, true);
  assert.equal(h.session[PRESENTATION_KEY], undefined);
  assert.equal((await h.operations.readState()).mode, "locked");
  h.source.failTab = null;
  await h.controller.clear();
  assert.equal((await h.controller.status()).unverified, false);
});

test("capture metadata failure still locks and cannot redistribute a quote", async () => {
  const h = setup(); await show(h);
  h.chrome.storage.session.get = async () => { throw new Error("Unavailable session area"); };
  const reply = await h.sendSignal("capture-requested");
  assert.equal(reply.ok, true);
  assert.equal(reply.state.mode, "locked");
  assert.ok(h.deliveries.slice(-2).every((d) => !d.approvedMessage));
  assert.equal(h.docs.get(1).approvedMessageId, null);
});

test("same consumed join does not clear a newly approved message or undo manual unlock", async () => {
  const h = setup();
  await h.sendSignal("meeting-joined");
  await show(h);
  const id = h.session[PRESENTATION_KEY].id;
  await h.sendSignal("meeting-joined");
  assert.equal(h.session[PRESENTATION_KEY].id, id);
});
