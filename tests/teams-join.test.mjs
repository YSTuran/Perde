import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const code = await readFile(new URL("../dist/integrations/teams-join.js", import.meta.url), "utf8");
const MAIN = "perde.integrations.teams.enabled";
const JOIN = "perde.integrations.teams.lockOnJoin";
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

function button(label, options = {}) {
  return {
    textContent: options.text ?? "",
    getAttribute: (name) => name === "aria-label" ? label : name === "title" ? options.title ?? null : null,
    closest: () => options.hidden ? {} : null,
    getClientRects: () => options.noRect ? [] : [{}],
    style: { display: "block", visibility: "visible", opacity: "1", ...options.style },
  };
}

async function setup({ early = true, main = true, path = "/v2/", buttons = [] } = {}) {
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
        receiver({ kind: "GET_TEAMS_JOIN_STATUS" }, { id: chrome.runtime.id }, (value) => resolve(value.joinStatus));
      });
    },
  };
}


const guest = () => [button("Leave"), button("Unmute (Ctrl+Shift+M)"), button("People")];
const host = () => [button("Leave (Ctrl+Shift+H)"), button("Turn camera off"), button("Share content")];
const turkish = () => [button("Toplantıdan ayrıl"), button("Sesi kapat"), button("Katılımcılar")];

test("Teams participant/host and TR toolbar fixtures lock once per recognized participation", async () => {
  for (const controls of [guest(), host(), turkish()]) {
    const h = await setup({ buttons: controls });
    assert.equal(h.events.length, 1);
    assert.equal(h.events[0].signal.platform, "teams");
    assert.equal((await h.status()).lock, "applied");
    for (let i = 0; i < 4; i++) await h.setControls(controls);
    await h.status();
    assert.equal(h.events.length, 1, "a manual unlock must not be undone by checks or toolbar changes");
  }
});

test("reported Turkish Ayrıl control is recognized through aria-label, visible text or title", async () => {
  for (const exit of [button("Ayrıl"), button(null, { text: "Ayrıl" }), button(null, { title: "Ayrıl" })]) {
    const controls = [exit, button("Mikrofon"), button("Paylaş")];
    const h = await setup({ buttons: controls });
    assert.equal(h.events.length, 1);
    assert.equal(h.events[0].signal.type, "meeting-joined");
    assert.equal((await h.status()).lock, "applied");
    await h.setControls(controls);
    await h.status();
    assert.equal(h.events.length, 1, "checking or redrawing must not undo a subsequent manual unlock");
  }
});

test("Teams app home, prejoin, waiting room and incomplete/hidden toolbars cannot claim participation", async () => {
  const home = await setup({ path: "/", buttons: [button("Meet now"), button("Chat")] });
  assert.equal(home.events.length, 0);
  for (const controls of [
    [button("Join now"), button("Microphone"), button("Camera")],
    [button("Leave"), button("Microphone")], // Waiting room; no in-meeting tool.
    [button("Leave"), button("Participants")], // Incomplete toolbar.
    [button("Leave", { hidden: true }), button("Microphone"), button("Participants")],
    [button("Leave", { style: { opacity: "0" } }), button("Camera"), button("Share")],
    [button("Ayrıl")],
    [button("Ayrıl"), button("Mikrofon")],
    [button("Ayrıl"), button("Paylaş")],
    [button("Ayrıl", { hidden: true }), button("Mikrofon"), button("Paylaş")],
  ]) {
    const h = await setup({ buttons: controls });
    assert.equal(h.events.length, 0);
  }
});

test("Teams exit and rejoin, late enabling, and parent off/on follow the Meet lock policy", async () => {
  const h = await setup({ early: false, buttons: guest() });
  assert.equal(h.events.length, 0);
  await h.setting(JOIN, true);
  assert.equal(h.events.length, 1);
  await h.setting(MAIN, false);
  assert.equal((await h.status()).presence, "disabled");
  assert.equal(h.local[JOIN], true);
  await h.setting(MAIN, true);
  assert.equal(h.events.length, 1);
  await h.setControls([]);
  await h.setControls(guest());
  assert.equal(h.events.length, 1);
  await h.setControls([button("Rejoin")]);
  await h.tick(700);
  await h.setControls(guest());
  assert.equal(h.events.length, 2);
  assert.ok(h.events.every((event) => event.signal.type === "meeting-joined"));
  assert.equal(JSON.stringify(h.events).includes("123456789"), false);
});

test("Teams failed lock is shown as unverified and does not repeatedly relock", async () => {
  const h = await setup({ early: false, buttons: guest() });
  h.chrome.runtime.sendMessage = async (message) => { h.events.push(message); return { ok: false, error: "No receiver" }; };
  await h.setting(JOIN, true);
  assert.equal((await h.status()).lock, "unverified");
  await h.setControls(host());
  assert.equal(h.events.length, 1);
});

test("Teams SPA navigation alone does not consume a new participation after a manual unlock", async () => {
  const h = await setup({ buttons: guest() });
  assert.equal(h.events.length, 1);
  await h.route("/other-view");
  await h.status();
  assert.equal(h.events.length, 1);
});

test("Teams home/prejoin at the same route stays outside; a full toolbar then locks", async () => {
  const h = await setup({ buttons: [button("Şimdi katıl"), button("Kamera"), button("Mikrofon")] });
  assert.equal((await h.status()).presence, "outside");
  assert.equal(h.events.length, 0);
  await h.setControls([button("Ayrıl"), button("Mikrofonu kapat (Ctrl+Shift+M)"), button("Paylaşma")]);
  assert.equal((await h.status()).lock, "applied");
  assert.equal(h.events.length, 1);
});
