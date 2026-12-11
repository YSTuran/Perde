import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness } from "./helpers/presentation-mock.mjs";
import { DAILY_KEY } from "../dist/shared/daily.js";

test("worker only permits popup profile changes; WhatsApp may read settings but other origins and frames cannot", async () => {
  const h = presentationHarness();
  await import("../dist/background/service-worker.js?daily-dispatch");
  for (let i = 0; i < 30; i++) await Promise.resolve();
  const send = (message, sender) => new Promise((resolve) => h.events.message(message, sender, resolve));
  const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
  const page = { id: "extension", tab: { id: 1, url: "https://web.whatsapp.com/" },
    url: "https://web.whatsapp.com/", frameId: 0, documentId: "document-id" };
  for (const sender of [page, { ...page, frameId: 1 }, { ...page, url: "https://example.test/" },
    { ...popup, id: "foreign" }, { ...popup, tab: { id: 1 } }]) {
    assert.equal((await send({ kind: "SET_DAILY_SETTINGS", profile: "shared" }, sender)).ok, false);
    assert.equal((await send({ kind: "GET_DAILY_STATUS" }, sender)).ok, false);
  }
  assert.equal(h.local[DAILY_KEY], undefined);
  assert.equal((await send({ kind: "GET_DAILY_SETTINGS" }, page)).dailySettings.profile, "off");
  for (const sender of [{ ...page, frameId: 1 }, { ...page, url: "https://example.test/" },
    { ...page, documentLifecycle: "prerender" }])
    assert.equal((await send({ kind: "GET_DAILY_SETTINGS" }, sender)).ok, false);
  const before = structuredClone(h.local["perde.protectionState"]);
  const reply = await send({ kind: "SET_DAILY_SETTINGS", profile: "shared" }, popup);
  assert.equal(reply.ok, true);
  assert.equal(h.local[DAILY_KEY].profile, "shared");
  assert.deepEqual(h.local["perde.protectionState"], before);
  assert.equal((await send({ kind: "SET_DAILY_SETTINGS", profile: "intensive" }, popup)).ok, true);
  assert.equal(h.local[DAILY_KEY].profile, "intensive");
  assert.deepEqual(h.local["perde.protectionState"], before);
});
