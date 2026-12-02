(() => {
  const MAIN_KEY = "perde.integrations.meet.enabled";
  const JOIN_KEY = "perde.integrations.meet.lockOnJoin";
  const LEAVE = ["leave call", "leave the call", "gorusmeden cik", "gorusmeden ayril", "aramadan ayril", "cagridan ayril", "toplantidan ayril"];
  const TOOLS = ["turn on microphone", "turn off microphone", "turn on camera", "turn off camera",
    "mikrofonu ac", "mikrofonu kapat", "kamerayi ac", "kamerayi kapat", "present now", "simdi sun"];
  const OUTSIDE = ["join now", "ask to join", "rejoin", "return to home screen", "simdi katil",
    "katilma istegi gonder", "katilmayi iste", "katilmak icin izin iste", "yeniden katil", "tekrar katil", "ana ekrana don"];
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
    if (location.pathname === "/") return "outside";
    // Unknown routes/languages are not silently classified as joined.
    if (!/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(location.pathname)) return "unknown";
    let leave = false, tool = false, outside = false;
    const buttons = document.querySelectorAll<HTMLElement>('button, [role="button"]');
    if (buttons.length > 500) return "unknown";
    for (const button of Array.from(buttons)) {
      // Only bounded control labels, never chat or participant lists.
      const labels = [button.getAttribute("aria-label"), button.getAttribute("data-tooltip"), button.textContent]
        .filter((label): label is string => typeof label === "string" && label.length <= 160).map(normalize);
      const isLeave = matches(labels, LEAVE), isTool = matches(labels, TOOLS), isOutside = matches(labels, OUTSIDE);
      if (!(isLeave || isTool || isOutside) || !visible(button)) continue;
      leave ||= isLeave; tool ||= isTool; outside ||= isOutside;
    }
    if (leave && tool) return "joined";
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
        version: 1, platform: "meet", type: "meeting-joined", attemptId: currentEpisode, occurredAt: Date.now(),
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
      observer.observe(document, { subtree: true, childList: true, attributes: true,
        attributeFilter: ["aria-label", "data-tooltip", "aria-hidden", "hidden", "style", "class"] });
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
      !("kind" in message) || message.kind !== "GET_MEET_JOIN_STATUS") return false;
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
