import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const code = await readFile(new URL("../dist/integrations/meet-join.js", import.meta.url), "utf8");
const MAIN = "perde.integrations.meet.enabled";
const JOIN = "perde.integrations.meet.lockOnJoin";
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function button(label, options = {}) {
  return {
    textContent: options.text ?? "",
    getAttribute: (name) => name === "aria-label" ? label : null,
    closest: () => options.hidden ? {} : null,
    getClientRects: () => options.noRect ? [] : [{}],
    style: { display: "block", visibility: "visible", opacity: "1", ...options.style },
  };
}

async function setup({ early = true, main = true, path = "/abc-defg-hij", buttons = [] } = {}) {
  let now = 1000, serial = 0, domChanged, storageChanged, receiver;
  let controls = buttons;
  const timers = new Map(), events = [], listeners = {}, local = { [MAIN]: main, [JOIN]: early };
  const location = { pathname: path };
  const chrome = {
    runtime: {
      id: "test-extension", onMessage: { addListener: (fn) => { receiver = fn; } },
      async sendMessage(message) {
        events.push(structuredClone(message));
        return { ok: true, state: { mode: "locked" }, verification: { totalTabs: 1, verifiedTabs: 1 } };
      },
    },
    storage: { onChanged: { addListener: (fn) => { storageChanged = fn; } },
      local: { async get() { return { ...local }; } } },
  };
  vm.runInNewContext(code, {
    crypto, chrome, location, Date: { now: () => now },
    document: { querySelectorAll: () => controls },
    window: { addEventListener: (event, fn) => { listeners[event] = fn; } },
    getComputedStyle: (element) => element.style,
    MutationObserver: class {
      constructor(fn) { domChanged = fn; }
      observe() {} disconnect() {}
    },
    setTimeout: (fn, delay) => { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
  });
  await flush();
  return {
    events, local, location, chrome,
    async setControls(next) { controls = next; domChanged(); await this.tick(100); },
    async tick(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) { timers.delete(id); timer.fn(); }
      }
      await flush();
    },
    async setting(key, value) {
      local[key] = value; storageChanged({ [key]: { newValue: value } }, "local"); await flush();
    },
    async route(pathname) { location.pathname = pathname; listeners.popstate(); await this.tick(100); },
    status() {
      return new Promise((resolve) => {
        receiver({ kind: "GET_MEET_JOIN_STATUS" }, { id: chrome.runtime.id }, (value) => resolve(value.joinStatus));
      });
    },
  };
}

const englishCall = () => [button("Leave call"), button("Turn off microphone (Ctrl + D)")];
const turkishCall = () => [button("Görüşmeden ayrıl"), button("Mikrofonu kapat (Ctrl + D)")];

test("home and camera preparation never emit a join event", async () => {
  const h = await setup({ path: "/", buttons: englishCall() });
  assert.equal(h.events.length, 0);
  await h.setControls([button("Join now"), button("Turn off microphone")]);
  await h.route("/abc-defg-hij");
  assert.equal((await h.status()).presence, "outside");
  assert.equal(h.events.length, 0);
});

test("visible TR and EN in-call controls produce one join per document episode", async () => {
  for (const controls of [englishCall(), turkishCall(),
    [button("Görüşmeden çık"), button("Mikrofonu kapat (Ctrl + D)")]]) {
    const h = await setup({ buttons: controls });
    assert.equal(h.events.length, 1);
    assert.equal(h.events[0].signal.type, "meeting-joined");
    assert.equal((await h.status()).lock, "applied");
    for (let i = 0; i < 10; i++) await h.setControls(controls);
    assert.equal(h.events.length, 1, "manual unlock must not be followed by DOM-driven relocking");
  }
});

test("unknown/hidden controls never pretend to be joined", async () => {
  for (const controls of [
    [button("Leave call", { hidden: true }), button("Turn off microphone")],
    [button("Leave call", { noRect: true }), button("Turn off microphone")],
    [button("Leave call", { style: { visibility: "hidden" } }), button("Turn off microphone")],
    [button("Leave call")], [button("Görüşmeden çık")],
    [button("Görüşmeden çık", { hidden: true }), button("Mikrofonu kapat")],
    [button("Anruf verlassen"), button("Mikrofon ausschalten")],
  ]) {
    const h = await setup({ buttons: controls });
    assert.equal(h.events.length, 0);
    assert.equal((await h.status()).presence, "unknown");
  }
  const unknownRoute = await setup({ path: "/lookup/synthetic", buttons: englishCall() });
  assert.equal(unknownRoute.events.length, 0);
});

test("flickering controls and brief prejoin-looking UI do not reset consumed join", async () => {
  const h = await setup({ buttons: englishCall() });
  await h.setControls([]);
  await h.tick(5000);
  await h.setControls(englishCall());
  await h.setControls([button("Join now")]);
  await h.setControls(englishCall());
  await h.tick(1000);
  assert.equal(h.events.length, 1);
});

test("confirmed leave then rejoin is a new episode; leaving never unlocks", async () => {
  const h = await setup({ buttons: englishCall() });
  await h.setControls([button("Rejoin")]);
  await h.tick(700);
  assert.equal(h.events.length, 1);
  await h.setControls(englishCall());
  assert.equal(h.events.length, 2);
  assert.notEqual(h.events[0].signal.attemptId, h.events[1].signal.attemptId);
  assert.ok(h.events.every((event) => event.signal.type === "meeting-joined"));
});

test("enabling mid-call locks once; parent off/on keeps choice and consumed episode", async () => {
  const h = await setup({ early: false, buttons: englishCall() });
  assert.equal(h.events.length, 0);
  await h.setting(JOIN, true);
  assert.equal(h.events.length, 1);
  await h.setting(MAIN, false);
  assert.equal(h.local[JOIN], true);
  assert.equal((await h.status()).presence, "disabled");
  await h.setting(MAIN, true);
  assert.equal(h.events.length, 1);
  await h.setting(JOIN, false);
  await h.setting(JOIN, true);
  assert.equal(h.events.length, 1);
});

test("new meeting route is a new episode without exporting the route", async () => {
  const h = await setup({ buttons: englishCall() });
  await h.route("/xyz-uvwx-rst");
  assert.equal(h.events.length, 2);
  assert.equal(JSON.stringify(h.events).includes("xyz-uvwx-rst"), false);
});

test("failed lock delivery reports unverified and does not repeatedly relock", async () => {
  const h = await setup({ early: false, buttons: englishCall() });
  h.chrome.runtime.sendMessage = async (message) => {
    h.events.push(message); return { ok: false, error: "No receiver" };
  };
  await h.setting(JOIN, true);
  assert.equal((await h.status()).lock, "unverified");
  await h.setControls(englishCall());
  assert.equal(h.events.length, 1);
});

test("page postMessage cannot forge the isolated-only joined event", async () => {
  const bridge = await readFile(new URL("../dist/integrations/meet-isolated.js", import.meta.url), "utf8");
  let listener;
  const events = [], window = { location: { origin: "https://meet.google.com" }, postMessage() {},
    addEventListener: (type, fn) => { if (type === "message") listener = fn; } };
  vm.runInNewContext(bridge, { window, crypto, setTimeout: () => 1, clearTimeout() {},
    chrome: { runtime: { onMessage: { addListener() {} }, sendMessage: async (message) => { events.push(message); } } } });
  listener({ source: window, origin: window.location.origin, data: {
    source: "perde-meet-main", version: 1, platform: "meet", type: "meeting-joined",
    attemptId: "12345678-abcd", occurredAt: 1000,
  } });
  assert.equal(events.length, 0); // No forged join or unverified readiness.
});

test("status check waits for an in-flight join lock without sending it twice", async () => {
  const h = await setup({ early: false, buttons: [button("Görüşmeden çık"), button("Mikrofonu kapat")] });
  let finish;
  h.chrome.runtime.sendMessage = (message) => {
    h.events.push(message);
    return new Promise((resolve) => { finish = resolve; });
  };
  await h.setting(JOIN, true);
  let returned = false;
  const status = h.status().then((value) => { returned = true; return value; });
  await flush();
  assert.equal(returned, false);
  finish({ ok: true, state: { mode: "locked" }, verification: { totalTabs: 1, verifiedTabs: 1 } });
  assert.equal((await status).lock, "applied");
  assert.equal(h.events.length, 1);
  await h.status();
  assert.equal(h.events.length, 1);
});

test("slow lock has a bounded pending status, then reports the eventual result", async () => {
  const h = await setup({ early: false, buttons: turkishCall() });
  let finish;
  h.chrome.runtime.sendMessage = () => new Promise((resolve) => { finish = resolve; });
  await h.setting(JOIN, true);
  const status = h.status();
  await flush();
  await h.tick(2000);
  assert.equal((await status).lock, "pending");
  finish({ ok: false, error: "No receiver" });
  await flush();
  assert.equal((await h.status()).lock, "unverified");
});
