import { t, errorText } from "../dist/locale/ui.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const source = (await readFile(new URL("../dist/popup/presentation-panel.js", import.meta.url), "utf8"))
  .replace(/^import .*;\r?\n/gm, "").replace("export function", "function");
const html = await readFile(new URL("../dist/popup/popup.html", import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
async function setup() {
  class Element {
    value = ""; textContent = ""; children = []; listeners = {}; hidden = false; disabled = false;
    append(child) { this.children.push(child); if (!this.value) this.value = child.value; }
    replaceChildren() { this.children = []; this.value = ""; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    get selectedOptions() { return this.children.filter(child => child.value === this.value); }
    focus() {}
  }
  const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
  const h = { elements, requests: [], status: { phase: "empty", captureBusy: false } };
  let receive;
  const context = vm.createContext({
    t, errorText, document: { getElementById: id => elements[id], createElement: () => new Element() },
    window: { addEventListener() {} }, setTimeout: () => 1, clearTimeout() {},
    PRESENTATION_MAX_LENGTH: 1000, deadline: promise => promise,
    chrome: { runtime: { id: "extension", onMessage: { addListener(fn) { receive = fn; } },
      async sendMessage(message) {
        h.requests.push(message);
        if (message.kind === "GET_PRESENTATION_TARGETS") return { ok: true, targets: [
          { tabId: 1, documentToken: "one", active: true }, { tabId: 2, documentToken: "two", active: false }] };
        if (message.kind === "PREVIEW_PRESENTATION") h.status = { phase: "preview", captureBusy: false, previewId: "ticket" };
        return { ok: true, presentation: { ...h.status } };
      } } },
  });
  vm.runInContext(source, context);
  context.initPresentationPanel(async () => true); await flush();
  h.emit = (changedTabId, invalidateDraft = false, id = "extension") =>
    receive({ kind: "PRESENTATION_STATUS_CHANGED", changedTabId, invalidateDraft }, { id });
  return h;
}
test("unrelated tab events preserve local draft text and do not trigger extra status polling", async () => {
  const h = await setup(), draft = h.elements.presentationDraft;
  draft.value = "Local draft"; draft.listeners.input();
  const requests = h.requests.length;
  h.emit(999); h.emit(2); h.emit(1, true, "foreign"); await flush();
  assert.equal(draft.value, "Local draft");
  assert.equal(h.requests.length, requests);
  h.emit(1); await flush();
  assert.equal(draft.value, "");
  assert.equal(h.elements.previewPresentation.disabled, true);
});
test("unrelated events preserve the preview ticket; target or sharing invalidation removes it", async () => {
  for (const sharing of [false, true]) {
    const h = await setup();
    h.elements.presentationDraft.value = "Preview sample";
    h.elements.presentationDraft.listeners.input();
    h.elements.previewPresentation.listeners.click(); await flush();
    assert.equal(h.elements.presentationPreviewText.textContent, "Preview sample");
    h.emit(999); await flush();
    assert.equal(h.elements.presentationPreviewText.textContent, "Preview sample");
    assert.equal(h.elements.approvePresentation.disabled, false);
    h.status = { phase: "empty", captureBusy: sharing };
    h.emit(sharing ? 9 : 1, sharing); await flush();
    assert.equal(h.elements.presentationPreviewText.textContent, "");
    assert.equal(h.elements.approvePresentation.disabled, true);
  }
});
