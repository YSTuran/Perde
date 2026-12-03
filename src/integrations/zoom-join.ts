(() => {
  const MAIN_KEY = "perde.integrations.zoom.enabled";
  const JOIN_KEY = "perde.integrations.zoom.lockOnJoin";
  const LEAVE = ["leave", "leave meeting", "end", "end meeting", "end meeting for all",
    "ayril", "cik", "toplantidan ayril", "toplantidan cik", "bitis", "sonlandir", "toplantiyi sonlandir"];
  const TOOLS = ["audio", "video", "mute", "unmute", "mute my audio", "unmute my audio",
    "start video", "stop video", "start my video", "stop my video", "ses", "sesi kapat", "sesi ac",
    "mikrofonu kapat", "mikrofonu ac", "videoyu baslat", "videoyu durdur"];
  const SESSION = ["participants", "chat", "share", "share screen", "katilimcilar", "sohbet", "paylas", "ekrani paylas"];
  const OUTSIDE = ["join", "join meeting", "rejoin", "join a meeting", "katil", "toplantiya katil", "yeniden katil"];
  let integrationEnabled = false;
  let joinEnabled = false;
  let settingsRevision = 0;
  let observing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let path = location.pathname; // Document-local only; never sent or stored.
  let episodeId: string | null = null;
  let attempted = false;
  let outsideSince: number | null = null;
  let lock: MeetJoinStatus["lock"] = "idle";
  let presence: MeetJoinStatus["presence"] = "disabled";
  let pendingLock: Promise<void> | undefined;
  let settingsReady: Promise<void> = Promise.resolve();

  function normalize(text: string): string {
    return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ı/g, "i").replace(/\s+/g, " ").trim();
  }

  function matches(labels: string[], candidates: string[]): boolean {
    return labels.some((label) => candidates.some((candidate) => label === candidate || label.startsWith(`${candidate} (`)));
  }

  function visible(element: HTMLElement): boolean {
    if (element.closest('[hidden], [aria-hidden="true"], [inert]') || !element.getClientRects().length) return false;
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && style.visibility !== "collapse" && style.opacity !== "0";
  }

  function detect(): "joined" | "outside" | "unknown" {
    if (!/^\/wc(?:\/|$)/.test(location.pathname)) return "outside";
    let leave = false, tool = false, session = false, outside = false;
    const buttons = document.querySelectorAll<HTMLElement>('button, [role="button"]');
    if (buttons.length > 500) return "unknown";
    for (const button of Array.from(buttons)) {
      // Only bounded control labels, never chat or participant lists.
      const labels = [button.getAttribute("aria-label"), button.getAttribute("data-tooltip"), button.getAttribute("title"), button.textContent]
        .filter((label): label is string => typeof label === "string" && label.length <= 160).map(normalize);
      const isLeave = matches(labels, LEAVE), isTool = matches(labels, TOOLS), isOutside = matches(labels, OUTSIDE);
      const isSession = matches(labels, SESSION);
      if (!(isLeave || isTool || isOutside || isSession) || !visible(button)) continue;
      leave ||= isLeave; tool ||= isTool; session ||= isSession; outside ||= isOutside;
    }
    if (leave && tool && session) return "joined";
    if (!leave && outside) return "outside";
    return "unknown";
  }

  function resetEpisode(): void {
    episodeId = null; attempted = false; outsideSince = null; lock = "idle";
  }

  function evaluate(): void {
    if (!integrationEnabled || !joinEnabled) { presence = "disabled"; return; }
    if (path !== location.pathname) { path = location.pathname; resetEpisode(); }
    presence = detect();
    if (presence === "joined") {
      outsideSince = null;
      episodeId ??= crypto.randomUUID();
      if (attempted) return;
      attempted = true; // Includes failures: never fight a subsequent explicit manual unlock.
      lock = "pending";
      const currentEpisode = episodeId;
      const signal: MeetingSignal = {
        version: 1, platform: "zoom", type: "meeting-joined", attemptId: currentEpisode, occurredAt: Date.now(),
      };
      pendingLock = chrome.runtime.sendMessage({ kind: "MEETING_SIGNAL", signal } satisfies RuntimeRequest)
        .then((reply: RuntimeReply) => {
          if (episodeId !== currentEpisode) return;
          lock = reply?.ok && "state" in reply && reply.state.mode === "locked" &&
            "verification" in reply && reply.verification !== undefined &&
            reply.verification.verifiedTabs === reply.verification.totalTabs ? "applied" : "unverified";
        }).catch(() => { if (episodeId === currentEpisode) lock = "unverified"; });
    } else if (presence === "outside" && episodeId) {
      // Positive prejoin/rejoin evidence must persist. Missing controls alone never reset.
      outsideSince ??= Date.now();
      if (Date.now() - outsideSince >= 600) resetEpisode();
      else schedule(600);
    } else {
      outsideSince = null;
    }
  }

  function schedule(delay = 100): void {
    if (!observing || timer !== undefined) return;
    timer = setTimeout(() => { timer = undefined; evaluate(); }, delay);
  }

  const observer = new MutationObserver(() => schedule());
  function applySettings(): void {
    const active = integrationEnabled && joinEnabled;
    if (!active) {
      observing = false; observer.disconnect(); clearTimeout(timer); timer = undefined;
      presence = "disabled";
      return; // Keep this document's consumed episode when toggled off/on.
    }
    if (!observing) {
      observing = true;
      observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true,
        attributeFilter: ["aria-label", "data-tooltip", "title", "aria-hidden", "hidden", "style", "class"] });
    }
    evaluate();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(MAIN_KEY in changes || JOIN_KEY in changes)) return;
    settingsRevision++;
    if (changes[MAIN_KEY]) integrationEnabled = changes[MAIN_KEY].newValue === true;
    if (changes[JOIN_KEY]) joinEnabled = changes[JOIN_KEY].newValue === true;
    // Re-read both keys to handle changes while the initial read was outstanding.
    loadSettings();
  });

  function loadSettings(): void {
    const revision = settingsRevision;
    settingsReady = chrome.storage.local.get([MAIN_KEY, JOIN_KEY]).then((values) => {
      if (revision !== settingsRevision) return;
      integrationEnabled = values[MAIN_KEY] === true; joinEnabled = values[JOIN_KEY] === true;
      applySettings();
    }).catch(() => { if (revision === settingsRevision) { integrationEnabled = false; applySettings(); } });
    applySettings();
  }

  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || !message || typeof message !== "object" ||
      !("kind" in message) || message.kind !== "GET_ZOOM_JOIN_STATUS") return false;
    // Wait for the lock triggered by this check before reporting its result.
    // The deadline still lets the popup distinguish a slow lock from a failure.
    void settingsReady.then(async () => {
      evaluate();
      let deadline: ReturnType<typeof setTimeout> | undefined;
      try {
        if (lock === "pending" && pendingLock) {
          await Promise.race([pendingLock, new Promise<void>((resolve) => {
            deadline = setTimeout(resolve, 2000);
          })]);
        }
        sendResponse({ ok: true, joinStatus: { version: 1, presence, lock } } satisfies RuntimeReply);
      } finally { clearTimeout(deadline); }
    });
    return true;
  });
  window.addEventListener("popstate", () => schedule());
  window.addEventListener("pageshow", () => schedule());
  loadSettings();
})();
