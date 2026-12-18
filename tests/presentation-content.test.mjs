import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const source = await readFile(new URL("../dist/content/whatsapp.js", import.meta.url), "utf8");

function setup(initialTransport = () => new Promise(() => {}), language) {
  let receive, now = 1000, serial = 0;
  let transport = initialTransport;
  const timers = new Map(), events = {}, sent = [], elements = [];
  class Element {
    constructor(tag) { this.tag = tag; this.dataset = {}; this.style = {}; this.attributes = {}; this.children = []; this.isConnected = false; elements.push(this); }
    textContent = "";
    append(...children) { this.children.push(...children); for (const child of children) child.isConnected = true; }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    matches() { return this.open === true; }
    showPopover() { this.open = true; }
    hidePopover() { this.open = false; }
    attachShadow() { this.shadow = new Element("shadow"); return this.shadow; }
    set innerHTML(_) { throw new Error("HTML insertion forbidden"); }
  }
  const root = new Element("root"), body = new Element("body");
  root.dataset.perdeDailyReady = "true"; // Verified daily bootstrap.
  const chrome = { runtime: { id: "extension", onMessage: { addListener(fn) { receive = fn; } },
    sendMessage(message) { sent.push(message); return transport(message); } } };
  vm.runInNewContext(source, { perdeLanguage: language, crypto, chrome, HTMLDivElement: Element, Date: { now: () => now },
    document: { documentElement: root, body, getElementById: () => null, createElement: (tag) => new Element(tag),
      addEventListener(name, fn) { events[name] = fn; } },
    window: { addEventListener(name, fn) { events[name] = fn; }, getSelection: () => ({ toString: () => "Only selected 🙂" }) },
    MutationObserver: class { observe() {} },
    setTimeout(fn, delay) { const id = ++serial; timers.set(id, { fn, due: now + delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  });
  const send = (message, sender = { id: "extension" }) => {
    let reply; receive(message, sender, (value) => { reply = value; }); return reply;
  };
  const metadata = () => send({ kind: "GET_PRESENTATION_DOCUMENT" }).presentationDocument;
  return { root, body, elements, sent, events, timers, send, metadata,
    setTransport(fn) { transport = fn; },
    apply(revision, approvedMessage, mode = "locked") { return send({ kind: "APPLY_STATE",
      state: { schemaVersion: 1, mode, revision, updatedAt: now }, approvedMessage }); },
    message(text = '<img src=x onerror="attack()"> https://example.test/ 🙂') {
      return { id: "approved-id", text, targetTabId: 1, documentToken: metadata().documentToken, expiresAt: now + 300000 };
    },
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) if (timer.due <= now) { timers.delete(id); timer.fn(); }
    },
    quote() { return elements.find((element) => element.tag === "p" && element.attributes.tabindex === "0"); },
  };
}

test("changing curtain language preserves the approved text, expiry and lock revision", () => {
  let changed, english = false;
  const language = { text: text => english && text === "Onaylı mesaj" ? "Approved message" : text, onChange: fn => { changed = fn; } };
  const h = setup(undefined, language);
  h.apply(1); h.apply(2, h.message("Onaylı mesaj"));
  const before = h.metadata(), timers = h.timers.size;
  english = true; changed();
  assert.equal(h.elements.find(element => element.tag === "strong").textContent, "Approved message");
  assert.equal(h.quote().textContent, "Onaylı mesaj");
  assert.deepEqual(h.metadata(), before);
  assert.equal(h.timers.size, timers);
});

test("approved text is literal, inert and confined to the opaque closed-shadow curtain", () => {
  const h = setup(); h.apply(1);
  const message = h.message(), reply = h.apply(2, message);
  assert.equal(reply.approvedMessageId, message.id);
  assert.equal(h.quote().textContent, message.text);
  assert.equal(h.quote().children.length, 0);
  assert.equal(h.quote().style.display, "block");
  assert.equal(h.body.attributes.inert, "");
  assert.equal(h.root.dataset.perdeState, "locked");
});

test("wrong document, expired payload and oversized content never render", () => {
  for (const override of [{ documentToken: "other" }, { expiresAt: 999 }, { text: "x".repeat(1001) }, { expiresAt: Infinity }]) {
    const h = setup(); h.apply(1);
    assert.equal(h.apply(2, { ...h.message(), ...override }).approvedMessageId, null);
    assert.equal(h.quote().textContent, "");
  }
});

test("clear, expiry and pagehide reject replay at the same or older revision", () => {
  for (const reason of ["clear", "expiry", "pagehide"]) {
    const h = setup(); h.apply(1); const message = h.message(); h.apply(2, message);
    if (reason === "clear") h.apply(3);
    if (reason === "expiry") h.advance(300000);
    if (reason === "pagehide") h.events.pagehide();
    assert.equal(h.quote().textContent, "");
    assert.equal(h.apply(2, message).approvedMessageId, null);
    assert.equal(h.root.dataset.perdeState, "locked");
    if (reason === "pagehide") assert.equal(h.sent.at(-1).kind, "PRESENTATION_DOCUMENT_CLOSED");
  }
});

test("unlock clears the message; new documents never receive text from GET_STATE", () => {
  const h = setup(); h.apply(1); h.apply(2, h.message()); h.apply(3, undefined, "unlocked");
  assert.equal(h.quote().textContent, "");
  assert.equal(h.body.attributes.inert, undefined);
  const newer = setup();
  assert.equal(newer.root.dataset.perdeState, "booting");
  assert.equal(newer.metadata().approvedMessageId, null);
  assert.equal(newer.sent[0].kind, "GET_STATE");
});

test("selected text is read only for an explicit matching unlocked document and trusted extension sender", () => {
  const h = setup(); h.apply(1, undefined, "unlocked");
  const request = { kind: "READ_PRESENTATION_SELECTION", documentToken: h.metadata().documentToken };
  assert.equal(h.send(request).selection, "Only selected 🙂");
  assert.equal(h.send({ ...request, documentToken: "other" }).ok, false);
  assert.equal(h.send(request, { id: "foreign" }), undefined);
  h.apply(2);
  assert.equal(h.send(request).ok, false);
  assert.equal(h.send({ kind: "APPLY_STATE", state: { schemaVersion: 1, mode: "unlocked", revision: 100 } }, { id: "foreign" }), undefined);
  assert.equal(h.root.dataset.perdeState, "locked");
});

test("native top-layer failure keeps content blocked and refuses a success acknowledgement", () => {
  const h = setup();
  const host = h.elements.find(element => element.id === "perde-protection-root");
  host.hidePopover();
  host.showPopover = () => { throw new Error("Native layer unavailable"); };
  assert.equal(h.apply(1).applied, false);
  assert.equal(h.root.dataset.perdeState, "locked");
  assert.equal(h.body.attributes.inert, "");
});

for (const failure of ["synchronous throw", "promise rejection"]) {
  const fail = () => {
    const error = new Error("Extension context invalidated.");
    if (failure === "synchronous throw") throw error;
    return Promise.reject(error);
  };
  test("pagehide handles " + failure + " after clearing approved text and covering the document", async () => {
    const h = setup();
    h.apply(1, h.message());
    let calls = 0, atSend;
    h.setTransport((message) => {
      calls++;
      atSend = { kind: message.kind, token: message.documentToken, text: h.quote().textContent,
        mode: h.root.dataset.perdeState, inert: h.body.attributes.inert };
      return fail();
    });
    assert.doesNotThrow(() => h.events.pagehide());
    await new Promise(setImmediate);
    assert.equal(calls, 1);
    assert.deepEqual(atSend, { kind: "PRESENTATION_DOCUMENT_CLOSED", token: h.metadata().documentToken,
      text: "", mode: "booting", inert: "" });
    assert.equal(h.metadata().approvedMessageId, null);
    assert.equal(h.timers.size, 0);
    assert.equal(h.body.attributes.inert, "");
  });
  test("initial load and BFCache restoration handle " + failure + " without revealing the page", async () => {
    const h = setup(fail);
    await new Promise(setImmediate);
    assert.equal(h.root.dataset.perdeState, "booting");
    assert.equal(h.body.attributes.inert, "");
    h.apply(1, undefined, "unlocked");
    assert.equal(h.body.attributes.inert, undefined);
    assert.doesNotThrow(() => h.events.pageshow({ persisted: true }));
    await new Promise(setImmediate);
    assert.equal(h.root.dataset.perdeState, "booting");
    assert.equal(h.body.attributes.inert, "");
    h.setTransport(() => Promise.resolve({ ok: true,
      state: { schemaVersion: 1, mode: "unlocked", revision: 2, updatedAt: 1000 } }));
    h.events.pageshow({ persisted: true });
    await new Promise(setImmediate);
    assert.equal(h.root.dataset.perdeState, "unlocked");
    assert.equal(h.body.attributes.inert, undefined);
  });
}
