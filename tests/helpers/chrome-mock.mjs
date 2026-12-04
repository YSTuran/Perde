export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

export function installChromeMock() {
  const calls = [];
  const local = { "perde.integrations.meet.enabled": true };
  const session = {};
  const area = (name, values) => ({
    async get(key) { calls.push(`${name}.get:${key}`); return structuredClone({ [key]: values[key] }); },
    async set(entries) { calls.push(`${name}.set`); Object.assign(values, structuredClone(entries)); },
    async remove(key) { calls.push(`${name}.remove`); delete values[key]; },
  });
  const chrome = {
    alarms: { async create() {}, async clear() { return true; }, onAlarm: { addListener() {} } },
    storage: { local: area("local", local), session: area("session", session) },
    permissions: { async contains() { calls.push("permission"); return true; } },
    scripting: { async getRegisteredContentScripts() { throw new Error("UI query entered lock path"); } },
    tabs: {
      onUpdated: { addListener() {} },
      async query(query) {
        calls.push("tabs.query");
        if (query.url !== "https://web.whatsapp.com/*") throw new Error("Unrelated tab query");
        return [{ id: 1 }, { id: 2 }];
      },
      async sendMessage(tabId, message, options) {
        calls.push(`deliver:${tabId}`);
        if (options.frameId !== 0) throw new Error("Must address the top frame");
        return acknowledgement(message.state, tabId);
      },
    },
  };
  globalThis.chrome = chrome;
  return { chrome, calls, local, session };
}

export function acknowledgement(state, tabId = 1) {
  return { applied: true, revision: state.revision, mode: state.mode,
    documentToken: `document-${tabId}`, appliedAt: Date.now() };
}

export const lockedState = { schemaVersion: 1, mode: "locked", revision: 3, updatedAt: 1000 };
export const signal = (type = "capture-requested") => ({
  version: 1, platform: "meet", type, attemptId: "12345678-abcd-4321", occurredAt: Date.now(),
});
