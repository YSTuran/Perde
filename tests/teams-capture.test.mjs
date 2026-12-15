import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const main = await readFile(new URL("../dist/integrations/teams-main.js", import.meta.url), "utf8");
const isolated = await readFile(new URL("../dist/integrations/teams-isolated.js", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

function setup(original, path = "/v2/", origin = "https://teams.live.com") {
  const messages = [], listeners = [];
  const devices = { getDisplayMedia: original };
  const window = {
    location: { origin, pathname: path },
    postMessage(data, origin) { messages.push({ data, origin }); },
    addEventListener(type, listener) { if (type === "message") listeners.push(listener); },
  };
  const context = vm.createContext({ window, navigator: { mediaDevices: devices }, crypto });
  vm.runInContext(main, context);
  return { messages, devices, window, context, listeners };
}

test("Teams capture preserves receiver, arguments, native promise and starts without waiting", async () => {
  const track = new EventTarget(), stream = new EventTarget();
  stream.getVideoTracks = () => [track];
  const promise = Promise.resolve(stream);
  let receiver, args;
  const h = setup(function getDisplayMedia(...values) { receiver = this; args = values; return promise; });
  const options = { video: true }, other = {};
  const returned = h.devices.getDisplayMedia.call(other, options);
  assert.equal(returned, promise);
  assert.equal(receiver, other);
  assert.equal(args[0], options);
  assert.equal(h.messages.at(-1).data.type, "capture-requested");
  await flush();
  assert.equal(h.messages.at(-1).data.type, "capture-started");
  track.dispatchEvent(new Event("ended"));
  stream.dispatchEvent(new Event("inactive"));
  assert.equal(h.messages.filter((m) => m.data.type === "capture-ended").length, 1);
  const events = h.messages.filter((m) => m.data.type.startsWith("capture"));
  assert.equal(new Set(events.map((m) => m.data.attemptId)).size, 1);
  assert.ok(events.every((m) => m.data.platform === "teams" && m.origin === h.window.location.origin));
  assert.deepEqual(Object.keys(events[0].data).sort(), ["attemptId", "occurredAt", "platform", "source", "type", "version"]);
});

test("Teams rejection and synchronous exception remain unchanged", async () => {
  const error = new Error("Denied");
  const h = setup(() => Promise.reject(error));
  await assert.rejects(h.devices.getDisplayMedia(), (value) => value === error);
  await flush();
  assert.equal(h.messages.at(-1).data.type, "capture-error");
  const sync = setup(() => { throw error; });
  assert.throws(() => sync.devices.getDisplayMedia(), (value) => value === error);
  assert.equal(sync.messages.at(-1).data.type, "capture-error");
});

test("Teams capture hook is idempotent across SPA routes and observation failure does not break capture", () => {
  const promise = Promise.resolve({});
  const h = setup(() => promise, "/home");
  const wrapper = h.devices.getDisplayMedia;
  vm.runInContext(main, h.context);
  assert.equal(h.devices.getDisplayMedia, wrapper);
  assert.equal(h.devices.getDisplayMedia(), promise);
  assert.equal(h.messages.some((m) => m.data.type === "capture-requested"), true);
  h.window.location.pathname = "/v2/";
  h.window.postMessage = () => { throw new Error("Cannot post"); };
  assert.equal(h.devices.getDisplayMedia(), promise);
});

test("missing capture API reports an unavailable hook", () => {
  const h = setup(undefined);
  assert.equal(h.messages.at(-1).data.ready, false);
});

test("Teams isolated bridge rejects foreign windows, malformed signals and page-forged joins", async () => {
  const messages = [], listeners = [];
  let receiver, probeId;
  const window = { location: { origin: "https://teams.live.com" },
    postMessage(data) { probeId = data.probeId; }, addEventListener(_, fn) { listeners.push(fn); } };
  const chrome = { runtime: { id: "extension", onMessage: { addListener(fn) { receiver = fn; } },
    sendMessage: async (value) => { messages.push(value); } } };
  vm.runInNewContext(isolated, { window, chrome, crypto: { randomUUID: () => "probe-12345678" },
    setTimeout: () => 1, clearTimeout() {} });
  const acknowledgeProbe = () => listeners[0]({ source: window, origin: window.location.origin,
    data: { source: "perde-teams-main", version: 1, platform: "teams", type: "bridge-ready", ready: true, probeId } });
  acknowledgeProbe();
  await flush();
  const valid = { source: "perde-teams-main", version: 1, platform: "teams", type: "capture-requested",
    attemptId: "12345678-abcd", occurredAt: 100 };
  const fire = (data, overrides = {}) => listeners[0]({ source: window, origin: window.location.origin, data, ...overrides });
  fire(valid, { source: {} });
  fire(valid, { origin: "https://evil.example" });
  fire({ ...valid, platform: "meet" });
  fire({ ...valid, type: "meeting-joined" });
  fire({ ...valid, occurredAt: Infinity });
  fire({ ...valid, attemptId: "short" });
  assert.equal(messages.length, 1); // Initial registration only.
  fire({ ...valid, secret: "must not be forwarded" });
  await flush();
  assert.equal(messages.length, 2);
  assert.equal(messages[1].signal.secret, undefined);
  let response;
  receiver({ kind: "GET_TEAMS_BRIDGE_STATUS" }, { id: "extension" }, (value) => { response = value; });
  acknowledgeProbe();
  await flush();
  assert.equal(response.bridgeStatus.ready, true);
});

test("Teams capture is installed only on the three exact allowed origins", () => {
  for (const origin of ["https://teams.live.com", "https://teams.microsoft.com", "https://teams.cloud.microsoft"]) {
    const h = setup(() => Promise.resolve({}), "/", origin);
    assert.equal(h.messages.at(-1).data.ready, true);
  }
  for (const origin of ["https://teams.microsoft.com.evil.test", "http://teams.live.com", "https://app.zoom.us"]) {
    const original = () => Promise.resolve({});
    const h = setup(original, "/", origin);
    assert.equal(h.devices.getDisplayMedia, original);
    assert.equal(h.messages.length, 0);
  }
});
