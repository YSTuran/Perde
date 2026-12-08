import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const main = await readFile(new URL("../dist/integrations/meet-main.js", import.meta.url), "utf8");
const isolated = await readFile(new URL("../dist/integrations/meet-isolated.js", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

function setup({ original = () => Promise.resolve(new EventTarget()), configurable = true,
  mainFirst = true, loadMain = true, origin = "https://meet.google.com" } = {}) {
  const messages = [], sent = [], listeners = new Map(), timers = new Map();
  let serial = 0, receive;
  const devices = {};
  Object.defineProperty(devices, "getDisplayMedia", { value: original, writable: true, configurable });
  const window = { location: { origin }, addEventListener(type, fn) {
    listeners.set(type, [...listeners.get(type) ?? [], fn]);
  }, postMessage(data, targetOrigin) {
    messages.push(data);
    queueMicrotask(() => fire(data, { origin: targetOrigin }));
  } };
  function fire(data, overrides = {}) {
    for (const fn of listeners.get("message") ?? []) fn({ data, source: window, origin, ...overrides });
  }
  const context = vm.createContext({ window, navigator: { mediaDevices: devices }, crypto,
    chrome: { runtime: { id: "extension", onMessage: { addListener(fn) { receive = fn; } },
      async sendMessage(message) { sent.push(message); return { ok: true, bridgeRegistered: true }; } } },
    setTimeout(fn) { const id = ++serial; timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); },
  });
  if (loadMain && mainFirst) vm.runInContext(main, context);
  vm.runInContext(isolated, context);
  if (loadMain && !mainFirst) vm.runInContext(main, context);
  return { window, devices, context, sent, messages, timers, fire, listeners,
    check(sender = { id: "extension" }) {
      return new Promise(resolve => receive({ kind: "GET_MEET_BRIDGE_STATUS" }, sender, resolve));
    },
    expire() { for (const fn of [...timers.values()]) fn(); },
    load() { vm.runInContext(main, context); },
  };
}

test("Meet readiness is verified in either loading order and never announced before the handshake", async () => {
  for (const mainFirst of [true, false]) {
    const h = setup({ mainFirst });
    assert.equal(h.sent.length, 0);
    await flush();
    assert.ok(h.sent.some(message => message.kind === "MEET_BRIDGE_READY"));
    const status = h.check(); await flush();
    assert.equal((await status).bridgeStatus.ready, true);
    assert.equal(h.timers.size, 0);
  }
});

test("missing, late or unpatchable capture hooks cannot claim readiness", async () => {
  for (const options of [{ loadMain: false }, { original: null }, { configurable: false }]) {
    const h = setup(options); await flush(); h.expire(); await flush();
    assert.equal(h.sent.length, 0);
    const status = h.check(); await flush(); h.expire();
    assert.equal((await status).bridgeStatus.ready, false);
  }
  const late = setup({ loadMain: false }); await flush(); late.expire(); await flush();
  late.load(); await flush();
  assert.equal(late.sent.some(message => message.kind === "MEET_BRIDGE_READY"), true);
});

test("each Meet check requires a fresh reply; replacing the hook revokes readiness", async () => {
  const h = setup(); await flush();
  const first = h.check(); await flush(); assert.equal((await first).bridgeStatus.ready, true);
  h.devices.getDisplayMedia = () => Promise.resolve({});
  const replaced = h.check(); await flush(); assert.equal((await replaced).bridgeStatus.ready, false);
  // A cached successful response must not satisfy a subsequent missing probe.
  h.window.postMessage = () => {};
  const absent = h.check();
  h.fire({ source: "perde-meet-main", version: 1, platform: "meet", type: "bridge-ready",
    ready: true, probeId: "previous-probe-1234" });
  await flush(); h.expire();
  assert.equal((await absent).bridgeStatus.ready, false);
});

test("Meet preserves native arguments, receiver, promise and one ended event", async () => {
  const track = new EventTarget(), stream = new EventTarget();
  stream.getVideoTracks = () => [track];
  const promise = Promise.resolve(stream);
  let receiver, args;
  const h = setup({ original: function getDisplayMedia(...values) { receiver = this; args = values; return promise; } });
  await flush();
  const wrapper = h.devices.getDisplayMedia, target = {}, options = { video: true };
  assert.equal(wrapper.call(target, options), promise);
  assert.equal(receiver, target); assert.equal(args[0], options);
  await flush();
  track.dispatchEvent(new Event("ended")); stream.dispatchEvent(new Event("inactive"));
  await flush();
  assert.deepEqual(h.sent.filter(message => message.kind === "MEETING_SIGNAL").map(message => message.signal.type),
    ["capture-requested", "capture-started", "capture-ended"]);
  h.load(); assert.equal(h.devices.getDisplayMedia, wrapper);
  h.window.postMessage = () => { throw new Error("post failed"); };
  assert.equal(wrapper.call(target, options), promise);
  await flush();
});

test("native rejection and synchronous error retain their original identity", async () => {
  const error = new Error("User denied");
  const h = setup({ original: () => Promise.reject(error) }); await flush();
  await assert.rejects(h.devices.getDisplayMedia(), value => value === error); await flush();
  assert.equal(h.sent.at(-1).signal.type, "capture-error");
  const sync = setup({ original: () => { throw error; } }); await flush();
  assert.throws(() => sync.devices.getDisplayMedia(), value => value === error);
  await flush(); assert.equal(sync.sent.at(-1).signal.type, "capture-error");
});

test("foreign windows, malformed signals and uncorrelated readiness cannot cross the Meet bridge", async () => {
  const h = setup({ loadMain: false }); await flush();
  const data = { source: "perde-meet-main", version: 1, platform: "meet",
    type: "capture-requested", attemptId: "attempt-12345678", occurredAt: 1 };
  h.fire(data, { source: {} }); h.fire(data, { origin: "https://evil.test" });
  for (const override of [{ type: "meeting-joined" }, { platform: "zoom" }, { attemptId: "x" }, { occurredAt: Infinity }])
    h.fire({ ...data, ...override });
  h.fire({ ...data, type: "bridge-ready", ready: true, probeId: "not-pending-123456" });
  assert.equal(h.sent.length, 0);
  h.fire({ ...data, privateText: "must not pass" }); await flush();
  assert.equal(h.sent.length, 1); assert.equal(h.sent[0].signal.privateText, undefined);
  h.expire(); await flush();
});
