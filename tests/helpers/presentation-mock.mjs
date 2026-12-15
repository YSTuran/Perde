export function presentationHarness() {
  const local = {}, session = {}, alarms = new Map(), deliveries = [], notifications = [];
  let state = { schemaVersion: 1, mode: "unlocked", revision: 0, updatedAt: 1 };
  const tabs = new Map([1, 2].map((id) => [id, { id, active: id === 1, discarded: false, url: "https://web.whatsapp.com/" }]));
  const docs = new Map([1, 2].map((id) => [id, { version: 1, documentToken: "document-" + id,
    revision: 0, mode: "unlocked", approvedMessageId: null }]));
  const h = { local, session, alarms, deliveries, notifications, tabs, docs,
    failTab: null, selection: "<b>Yalnızca seçili metin</b>", afterApply: null,
    operations: {
      async readState() { return { ...state }; },
      async transition(mode, force = false) {
        if (force || mode !== state.mode) state = { ...state, mode, revision: state.revision + 1, updatedAt: Date.now() };
        local["perde.protectionState"] = { ...state };
        return { ...state };
      },
    } };
  const area = (values) => ({
    async get(keys) {
      if (Array.isArray(keys)) return Object.fromEntries(keys.map((key) => [key, structuredClone(values[key])]));
      return { [keys]: structuredClone(values[keys]) };
    },
    async set(items) { Object.assign(values, structuredClone(items)); },
    async remove(key) { delete values[key]; },
  });
  const events = {};
  const event = (name) => ({ addListener(fn) { events[name] = fn; } });
  const chrome = {
    runtime: { id: "extension", getURL: (path) => "chrome-extension://extension/" + path,
      async sendMessage(message) { notifications.push(structuredClone(message)); },
      onMessage: event("message"), onInstalled: event("installed"), onStartup: event("startup") },
    storage: { local: area(local), session: area(session) },
    alarms: { async create(name, info) { alarms.set(name, info); }, async clear(name) { return alarms.delete(name); }, onAlarm: event("alarm") },
    permissions: { async contains() { return true; }, onRemoved: event("permissions"), onAdded: event("permissionAdded") },
    scripting: { async getRegisteredContentScripts() { return []; }, async registerContentScripts() {},
      async updateContentScripts() {}, async unregisterContentScripts() {} },
    commands: { onCommand: event("command") },
    tabs: {
      onRemoved: event("removed"), onUpdated: event("updated"),
      async query({ url }) { return url === "https://web.whatsapp.com/*" ? [...tabs.values()] : []; },
      async get(id) { if (!tabs.has(id)) throw new Error("Closed tab"); return tabs.get(id); },
      async sendMessage(id, message) {
        if (h.failTab === id || !docs.has(id)) throw new Error("No receiver");
        const doc = docs.get(id);
        if (message.kind === "GET_PRESENTATION_DOCUMENT") return { ok: true, presentationDocument: { ...doc } };
        if (message.kind === "READ_PRESENTATION_SELECTION") return { ok: true, selection: h.selection, documentToken: doc.documentToken };
        if (message.kind === "APPLY_STATE") {
          deliveries.push({ tabId: id, ...structuredClone(message) });
          if (message.state.revision >= doc.revision) {
            doc.revision = message.state.revision; doc.mode = message.state.mode;
            doc.approvedMessageId = message.approvedMessage?.documentToken === doc.documentToken &&
              message.state.mode === "locked" ? message.approvedMessage.id : null;
          }
          if (h.afterApply) await h.afterApply(id, message);
          return { applied: true, ...doc, appliedAt: Date.now() };
        }
        throw new Error("Unknown request");
      },
    },
  };
  globalThis.chrome = chrome;
  return { ...h, chrome, events, source: h };
}
export const eventSignal = (type, attemptId = "attempt-12345678", platform = "teams") =>
  ({ version: 1, type, attemptId, platform, occurredAt: Date.now() });
export const meetingDoc = { tabId: 9, frameId: 0, documentId: "meeting-doc" };
