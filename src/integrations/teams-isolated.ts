(() => {
  const types = new Set(["capture-requested", "capture-started", "capture-error", "capture-ended"]);
  const origin = window.location.origin;
  const pending = new Map<string, (ready: boolean) => void>();
  function probe(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const id = crypto.randomUUID();
      const timer = setTimeout(() => finish(false), 300);
      function finish(ready: boolean): void {
        clearTimeout(timer); pending.delete(id); resolve(ready);
      }
      pending.set(id, finish);
      try { window.postMessage({ source: "perde-teams-isolated", type: "probe", probeId: id }, origin); }
      catch { finish(false); }
    }).catch(() => false);
  }
  function registerIfReady(): void {
    void probe().then((ready) => {
      if (ready) void chrome.runtime.sendMessage({ kind: "TEAMS_BRIDGE_READY" } satisfies RuntimeRequest).catch(() => undefined);
    });
  }
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== window.location.origin ||
      typeof event.data !== "object" || event.data === null) return;
    const data = event.data as Partial<MeetingSignal> & { source?: unknown; ready?: unknown; probeId?: unknown };
    if (data.source !== "perde-teams-main" || data.version !== 1 || data.platform !== "teams") return;
    if ((data.type as string) === "bridge-ready") {
      if (typeof data.probeId === "string") pending.get(data.probeId)?.(data.ready === true);
      return;
    }
    if (!types.has(data.type ?? "") || typeof data.attemptId !== "string" ||
      !/^[a-zA-Z0-9-]{8,64}$/.test(data.attemptId) || typeof data.occurredAt !== "number" ||
      !Number.isFinite(data.occurredAt) || data.occurredAt < 0) return;
    const signal: MeetingSignal = { version: 1, platform: "teams", type: data.type!,
      attemptId: data.attemptId, occurredAt: data.occurredAt };
    void chrome.runtime.sendMessage({ kind: "MEETING_SIGNAL", signal } satisfies RuntimeRequest).catch(() => undefined);
  });
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !message || typeof message !== "object" ||
      !("kind" in message) || message.kind !== "GET_TEAMS_BRIDGE_STATUS") return false;
    void probe().then((ready) => respond({ ok: true, bridgeStatus: { version: 1, ready } } satisfies RuntimeReply));
    return true;
  });
  window.addEventListener("pagehide", () => {
    for (const finish of [...pending.values()]) finish(false);
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) registerIfReady(); });
  registerIfReady();
})();
