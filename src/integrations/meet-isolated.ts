(() => {
  const origin = window.location.origin;
  const types = new Set(["capture-requested", "capture-started", "capture-error", "capture-ended"]);
  const pending = new Map<string, (ready: boolean) => void>();
  let registered = false, registering = false;

  function probe(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const id = crypto.randomUUID();
      const timer = setTimeout(() => finish(false), 250);
      function finish(ready: boolean): void {
        clearTimeout(timer); pending.delete(id); resolve(ready);
      }
      pending.set(id, finish);
      try { window.postMessage({ source: "perde-meet-isolated", type: "probe", probeId: id }, origin); }
      catch { finish(false); }
    }).catch(() => false);
  }
  async function registerIfReady(): Promise<void> {
    if (!(await probe()) || registered || registering) return;
    registering = true;
    try {
      const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "MEET_BRIDGE_READY" } satisfies RuntimeRequest);
      registered = reply?.ok === true;
    } catch { /* A later verified handshake can retry registration. */ }
    finally { registering = false; }
  }
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== origin || !event.data || typeof event.data !== "object") return;
    const data = event.data as { source?: unknown; version?: unknown; platform?: unknown; type?: unknown;
      probeId?: unknown; ready?: unknown; attemptId?: unknown; occurredAt?: unknown };
    if (data.source !== "perde-meet-main" || data.version !== 1 || data.platform !== "meet") return;
    if (data.type === "bridge-installed") { void registerIfReady(); return; }
    if (data.type === "bridge-ready") {
      if (typeof data.probeId === "string") pending.get(data.probeId)?.(data.ready === true);
      return;
    }
    if (typeof data.type !== "string" || !types.has(data.type) || typeof data.attemptId !== "string" ||
      !/^[a-zA-Z0-9-]{8,64}$/.test(data.attemptId) || typeof data.occurredAt !== "number" ||
      !Number.isFinite(data.occurredAt) || data.occurredAt < 0) return;
    const signal: MeetingSignal = { version: 1, platform: "meet", type: data.type as MeetingSignalType,
      attemptId: data.attemptId, occurredAt: data.occurredAt };
    void chrome.runtime.sendMessage({ kind: "MEETING_SIGNAL", signal } satisfies RuntimeRequest).catch(() => undefined);
  });
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !message || typeof message !== "object" ||
      !("kind" in message) || message.kind !== "GET_MEET_BRIDGE_STATUS") return false;
    // Each check gets its own nonce and deadline: an old success is not readiness.
    void probe().then((ready) => respond({ ok: true, bridgeStatus: { version: 1, ready } } satisfies RuntimeReply));
    return true;
  });
  window.addEventListener("pagehide", () => {
    for (const finish of [...pending.values()]) finish(false);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) { registered = false; void registerIfReady(); }
  });
  void registerIfReady();
})();
