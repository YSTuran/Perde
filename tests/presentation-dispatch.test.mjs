import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness } from "./helpers/presentation-mock.mjs";

test("worker reserves all text operations for extension UI and serializes approval against unlock", async () => {
  const h = presentationHarness();
  await import("../dist/background/service-worker.js?approved-dispatch");
  for (let i = 0; i < 30; i++) await Promise.resolve();
  const send = (message, sender) => new Promise((resolve) => h.events.message(message, sender, resolve));
  const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
  const page = { id: "extension", tab: { id: 1, url: "https://web.whatsapp.com/" },
    url: "https://web.whatsapp.com/", frameId: 0, documentId: "document-id" };
  for (const kind of ["GET_PRESENTATION_STATUS", "GET_PRESENTATION_TARGETS", "READ_PRESENTATION_SELECTION",
    "PREVIEW_PRESENTATION", "APPROVE_PRESENTATION", "CLEAR_PRESENTATION"]) {
    assert.equal((await send({ kind, tabId: 1, documentToken: "document-1", text: "secret", previewId: "bad" }, page)).ok, false);
  }
  assert.equal(h.session["perde.presentation.message.v1"], undefined);
  const preview = await send({ kind: "PREVIEW_PRESENTATION", tabId: 1, documentToken: "document-1", text: "Approved once" }, popup);
  const approved = send({ kind: "APPROVE_PRESENTATION", previewId: preview.presentation.previewId }, popup);
  const unlocked = send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" }, popup);
  assert.equal((await approved).ok, true);
  assert.equal((await unlocked).state.mode, "unlocked");
  assert.equal(h.session["perde.presentation.message.v1"], undefined);
  assert.equal(h.docs.get(1).approvedMessageId, null);
  assert.equal(h.docs.get(2).mode, "unlocked");
  const revision = h.docs.get(1).revision;
  const replay = await send({ kind: "APPROVE_PRESENTATION", previewId: preview.presentation.previewId }, popup);
  assert.equal(replay.ok, false);
  assert.equal(h.docs.get(1).revision, revision);
  const state = await send({ kind: "GET_STATE" }, page);
  assert.equal(JSON.stringify(state).includes("Approved once"), false);
});
