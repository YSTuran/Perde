import test from "node:test";
import assert from "node:assert/strict";
import { presentationHarness, eventSignal } from "./helpers/presentation-mock.mjs";
import { PresentationController, PRESENTATION_KEY } from "../dist/background/presentation.js";

const popup = { id: "extension", url: "chrome-extension://extension/popup/popup.html" };
let sequence = 0;
async function setup() {
  const h = presentationHarness();
  await import("../dist/background/service-worker.js?p1=" + ++sequence);
  for (let i = 0; i < 50; i++) await Promise.resolve();
  h.send = (message, sender = popup) => new Promise(resolve => h.events.message(message, sender, resolve));
  h.preview = () => h.send({ kind: "PREVIEW_PRESENTATION", tabId: 1, documentToken: "document-1", text: "approved sample" });
  h.show = async () => {
    const preview = await h.preview();
    const result = await h.send({ kind: "APPROVE_PRESENTATION", previewId: preview.presentation.previewId });
    assert.equal(result.ok, true);
    return result;
  };
  return h;
}
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
async function bounded(promise) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Emergency lock waited for an unrelated read")), 1000);
  })]); } finally { clearTimeout(timer); }
}

test("manual and keyboard locks survive session read, removal and alarm cleanup failures", async () => {
  for (const failure of ["get", "remove", "alarm"]) for (const keyboard of [false, true]) {
    const h = await setup();
    await h.show();
    const previousRevision = h.local["perde.protectionState"].revision;
    if (failure === "alarm") h.chrome.alarms.clear = async () => { throw new Error("Alarm unavailable"); };
    else {
      const original = h.chrome.storage.session[failure];
      h.chrome.storage.session[failure] = async key => {
        if (key === PRESENTATION_KEY) throw new Error("Session unavailable");
        return original(key);
      };
    }
    if (keyboard) {
      const delivered = deferred();
      h.source.afterApply = async () => { delivered.resolve(); };
      h.events.command("lock-presentation");
      await bounded(delivered.promise);
      for (let i = 0; i < 50; i++) await Promise.resolve();
    } else assert.equal((await h.send({ kind: "SET_PROTECTION_MODE", mode: "locked" })).ok, true);
    assert.ok(h.local["perde.protectionState"].revision > previousRevision);
    assert.ok([...h.docs.values()].every(doc => doc.mode === "locked" && doc.approvedMessageId === null));
    assert.ok(h.deliveries.slice(-2).every(message => !message.approvedMessage));
    if (failure === "remove") {
      // Failed cleanup leaves an old record; its revision must prevent replay
      // even after the controller is reconstructed.
      const restarted = new PresentationController({
        readState: async () => h.local["perde.protectionState"],
        transition: h.operations.transition,
      });
      await restarted.deliver(h.local["perde.protectionState"]);
      assert.ok(h.deliveries.slice(-2).every(message => !message.approvedMessage));
    }
  }
});

test("failed join bookkeeping cannot stop lock delivery on any meeting platform", async () => {
  for (const platform of ["meet", "zoom", "teams"]) for (const failure of ["get", "set"]) {
    const h = await setup();
    h.local["perde.integrations." + platform + ".enabled"] = true;
    h.local["perde.integrations." + platform + ".lockOnJoin"] = true;
    const original = h.chrome.storage.session[failure];
    h.chrome.storage.session[failure] = async value => {
      const keys = typeof value === "string" ? [value] : Object.keys(value);
      if (keys.some(key => key.includes(".joinOnce."))) throw new Error("Join metadata unavailable");
      return original(value);
    };
    const url = platform === "meet" ? "https://meet.google.com/abc-defg-hij" :
      platform === "zoom" ? "https://app.zoom.us/wc/123456789/join" : "https://teams.microsoft.com/v2/";
    const sender = { id: "extension", tab: { id: 90 + sequence, url }, url, frameId: 0,
      documentId: "join-p1-" + sequence, documentLifecycle: "active" };
    const message = { kind: "MEETING_SIGNAL", signal: eventSignal("meeting-joined", "episode-" + sequence, platform) };
    const result = await h.send(message, sender);
    assert.equal(result.ok, true, platform + " " + failure);
    assert.equal(result.verification.verifiedTabs, 2);
    assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
    {
      await h.send({ kind: "SET_PROTECTION_MODE", mode: "unlocked" });
      const duplicate = await h.send(message, sender);
      assert.equal(duplicate.state.mode, "unlocked", "failed metadata reads/writes still deduplicate within this worker");
    }
  }
});

test("hanging target, selection and status probes do not block manual or meeting locks", async () => {
  for (const kind of ["GET_PRESENTATION_TARGETS", "READ_PRESENTATION_SELECTION", "GET_PRESENTATION_STATUS", "GET_STATE"]) {
    for (const meeting of [false, true]) {
      const h = await setup();
      if (kind === "GET_PRESENTATION_STATUS" || kind === "GET_STATE") await h.show();
      const entered = deferred(), gate = deferred(), original = h.chrome.tabs.sendMessage;
      h.chrome.tabs.sendMessage = async (id, message, ...rest) => {
        if (message.kind === "GET_PRESENTATION_DOCUMENT") {
          entered.resolve(); await gate.promise;
        }
        return original(id, message, ...rest);
      };
      const read = h.send({ kind, tabId: 1, documentToken: "document-1" });
      await bounded(entered.promise);
      try {
        let result;
        if (meeting) {
          h.local["perde.integrations.teams.enabled"] = true;
          const url = "https://teams.microsoft.com/v2/";
          result = await bounded(h.send({ kind: "MEETING_SIGNAL", signal: eventSignal("capture-requested") },
            { id: "extension", tab: { id: 9, url }, url, frameId: 0, documentId: "meeting-doc" }));
        } else result = await bounded(h.send({ kind: "SET_PROTECTION_MODE", mode: "locked" }));
        assert.equal(result.ok, true, kind);
        assert.equal(result.verification.verifiedTabs, 2);
        assert.ok([...h.docs.values()].every(doc => doc.mode === "locked"));
      } finally { gate.resolve(); }
      const reply = await read;
      if (kind === "READ_PRESENTATION_SELECTION") assert.equal(reply.ok, false, "late selection must be rejected after locking");
    }
  }
});

test("a late failed status probe cannot clear a newer approved message", async () => {
  const h = await setup();
  await h.show();
  const gate = deferred(), entered = deferred(), original = h.chrome.tabs.sendMessage;
  let block = true;
  h.chrome.tabs.sendMessage = async (id, message, ...rest) => {
    if (block && message.kind === "GET_PRESENTATION_DOCUMENT") {
      block = false; entered.resolve(); await gate.promise; throw new Error("Old target lost");
    }
    return original(id, message, ...rest);
  };
  const read = h.send({ kind: "GET_PRESENTATION_STATUS" });
  await bounded(entered.promise);
  try {
    await bounded(h.send({ kind: "SET_PROTECTION_MODE", mode: "locked" }));
    await h.show();
    const newer = h.session[PRESENTATION_KEY].id;
    gate.resolve();
    const result = await read;
    assert.equal(result.presentation.phase, "showing");
    assert.equal(h.session[PRESENTATION_KEY].id, newer);
    assert.equal(h.docs.get(1).approvedMessageId, newer);
  } finally { gate.resolve(); }
});
