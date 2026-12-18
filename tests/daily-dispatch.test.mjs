import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness } from "./helpers/presentation-mock.mjs";
import { DAILY_KEY } from "../dist/shared/daily.js";

test("worker limits profile changes to its UI and WhatsApp settings reads to trusted documents", async () => {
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
  const url = h.chrome.runtime.getURL("setup/setup.html");
  const setupPage = { id: "extension", url, tab: { id: 42, url }, frameId: 0 };
  const revision = (await send({ kind: "GET_DAILY_SETTINGS" }, setupPage)).dailySettings.revision;
  const choose = { kind: "SET_DAILY_SETTINGS", profile: "shared", expectedRevision: revision };
  for (const sender of [{ ...setupPage, frameId: 1 }, { ...setupPage, id: "other" }, { ...setupPage, url: url + ".other" }]) {
    assert.equal((await send(choose, sender)).ok, false);
  }
  assert.equal((await send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" }, setupPage)).ok, false);
  assert.equal((await send(choose, setupPage)).ok, true);
  assert.equal((await send({ ...choose, profile: "off" }, setupPage)).ok, false);
  assert.equal(h.local[DAILY_KEY].profile, "shared");
  assert.deepEqual(h.local["perde.protectionState"], before);
  let opens = 0;
  h.chrome.runtime.openOptionsPage = async () => { opens++; };
  for (const reason of ["update", "chrome_update", "install"]) h.events.installed({ reason });
  assert.equal(opens, 1);
});
