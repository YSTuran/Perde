import test from "node:test";
import assert from "node:assert/strict";
import { chatDigits } from "../dist/shared/chat-number.js";
import { presentationHarness } from "./helpers/presentation-mock.mjs";

const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
const valid = { kind: "OPEN_NUMBER_CHAT", number: "+1 202 555 0123" };
let worker = 0;
async function setup() {
  const h = presentationHarness();
  const opened = [];
  h.chrome.tabs.create = async options => { opened.push(options); return { id: 3 }; };
  await import("../dist/background/service-worker.js?number-chat=" + ++worker);
  const send = (message, sender = popup) => new Promise(resolve => h.events.message(message, sender, resolve));
  return { ...h, opened, send };
}

test("numbers require explicit international format, a calling code and a valid national number", () => {
  assert.equal(chatDigits("+1 202 555 0123"), "12025550123");
  assert.equal(chatDigits("+90 532 123 45 67"), "905321234567");
  for (const bad of [undefined, 123, "", "05321234567", "905321234567", "00905321234567",
    "+999123456789", "+9005321234567", "+90 123", "+12025550123456789",
    "+12025550123?text=x", "+12025550123#x", "+12025550123/42", "+90test5321234567"]) {
    assert.equal(chatDigits(bad), null);
  }
});

test("only a trusted confirmation can open the fixed HTTPS destination and the extension stores no number", async () => {
  const h = await setup();
  const url = "https://web.whatsapp.com/";
  assert.equal((await h.send(valid, { id: "extension", url, tab: { id: 1, url } })).ok, false);
  assert.equal((await h.send({ ...valid, number: "+12025550123?text=hello" })).ok, false);
  assert.deepEqual(await h.send({ kind: "GET_CHAT_AVAILABILITY" }), { ok: true, chatAvailable: true });
  assert.deepEqual(h.opened, []);
  assert.deepEqual(await h.send(valid), { ok: true, chatOpened: true });
  assert.deepEqual(h.opened, [{ url: "https://wa.me/12025550123" }]);
  assert.ok(!JSON.stringify([h.local, h.session, h.notifications]).includes("2025550123"));
});

test("a preview or a later lock invalidates an already open form", async () => {
  const h = await setup();
  await h.send({ kind: "PREVIEW_PRESENTATION", tabId: 1, documentToken: "document-1", text: "sample" });
  assert.equal((await h.send({ kind: "GET_CHAT_AVAILABILITY" })).chatAvailable, false);
  assert.equal((await h.send(valid)).ok, false);
  await h.send({ kind: "CLEAR_PRESENTATION" });
  assert.equal((await h.send({ kind: "GET_CHAT_AVAILABILITY" })).chatAvailable, true);
  const locking = h.send({ kind: "SET_PROTECTION_MODE", mode: "locked" });
  const attempt = h.send(valid);
  assert.equal((await locking).state.mode, "locked");
  assert.equal((await attempt).ok, false);
  assert.deepEqual(h.opened, []);
});

test("active capture or an unavailable session fails closed", async () => {
  const h = await setup();
  h.session["perde.presentation.captures.v1"] = [{ key: "demo", tabId: 8, phase: "active" }];
  assert.equal((await h.send(valid)).ok, false);
  h.chrome.storage.session.get = async () => { throw new Error("unavailable"); };
  assert.equal((await h.send(valid)).ok, false);
  assert.deepEqual(h.opened, []);
});
