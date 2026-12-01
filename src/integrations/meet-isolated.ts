(() => {
  const MESSAGE_SOURCE = "perde-meet-main";
  const ALLOWED_TYPES: ReadonlySet<MeetingSignalType> = new Set([
    "capture-requested",
    "capture-started",
    "capture-error",
    "capture-ended",
  ]);

  function isBridgeSignal(value: unknown): value is MeetingSignal & { source: string } {
    if (typeof value !== "object" || value === null) {
      return false;
    }

    const candidate = value as Partial<MeetingSignal & { source: string }>;
    return (
      candidate.source === MESSAGE_SOURCE &&
      candidate.version === 1 &&
      candidate.platform === "meet" &&
      typeof candidate.type === "string" &&
      ALLOWED_TYPES.has(candidate.type as MeetingSignalType) &&
      typeof candidate.attemptId === "string" &&
      typeof candidate.occurredAt === "number"
    );
  }

  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (
      event.source !== window ||
      event.origin !== window.location.origin ||
      !isBridgeSignal(event.data)
    ) {
      return;
    }

    const signal: MeetingSignal = {
      version: 1,
      platform: "meet",
      type: event.data.type,
      attemptId: event.data.attemptId,
      occurredAt: event.data.occurredAt,
    };
    void chrome.runtime
      .sendMessage({ kind: "MEETING_SIGNAL", signal } satisfies RuntimeRequest)
      .catch(() => undefined);
  });

  void chrome.runtime
    .sendMessage({ kind: "MEET_BRIDGE_READY" } satisfies RuntimeRequest)
    .catch(() => undefined);
})();

