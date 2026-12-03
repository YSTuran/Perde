(() => {
  const types = new Set(["capture-requested", "capture-started", "capture-error", "capture-ended"]);
  let ready = false;
  const probe = (): void => window.postMessage({ source: "perde-teams-isolated", type: "probe" }, window.location.origin);
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== window.location.origin ||
      typeof event.data !== "object" || event.data === null) return;
    const data = event.data as Partial<MeetingSignal> & { source?: unknown; ready?: unknown };
    if (data.source !== "perde-teams-main" || data.version !== 1 || data.platform !== "teams") return;
    if ((data.type as string) === "bridge-ready") { ready = data.ready === true; return; }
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
    probe();
    setTimeout(() => respond({ ok: true, bridgeStatus: { version: 1, ready } } satisfies RuntimeReply), 100);
    return true;
  });
  probe();
  void chrome.runtime.sendMessage({ kind: "TEAMS_BRIDGE_READY" } satisfies RuntimeRequest).catch(() => undefined);
})();
