(() => {
  const ct = (source: string): string => globalThis.perdeLanguage?.text(source) ?? source;
  const OVERLAY_HOST_ID = "perde-protection-root";
  const documentToken = crypto.randomUUID();
  let lastAppliedAt = 0;
  let appliedRevision = -1;
  let activeMode: ProtectionMode | "booting" = "booting";
  let overlayHost: HTMLDivElement | null = null;
  let bodyObserver: MutationObserver | null = null;
  let quote: HTMLParagraphElement | null = null;
  let titleNode: HTMLElement | null = null;
  let descriptionNode: HTMLElement | null = null;
  let currentMessageId: string | null = null;
  let expiresAt = 0;
  let blockedMessageRevision = -1;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;
  let stateGeneration = 0;
  const MAX_TEXT = 1000;
  const MAX_LIFETIME = 5 * 60 * 1000;

  document.documentElement.dataset.perdeState = "booting";

  function ensureOverlay(): HTMLDivElement {
    if (overlayHost?.isConnected) {
      return overlayHost;
    }

    const existing = document.getElementById(OVERLAY_HOST_ID);
    if (existing instanceof HTMLDivElement) {
      overlayHost = existing;
      return existing;
    }

    const host = document.createElement("div");
    host.id = OVERLAY_HOST_ID;
    host.setAttribute("popover", "manual");
    host.setAttribute("role", "dialog");
    host.setAttribute("aria-modal", "true");
    host.setAttribute("aria-label", ct("WhatsApp Web sunum kilidi"));
    host.style.cssText = [
      "all:initial",
      "position:fixed",
      "inset:0",
      "width:100vw;height:100vh;max-width:none;max-height:none;margin:0;border:0",
      "z-index:2147483647",
      "display:none",
      "align-items:center",
      "justify-content:center",
      "box-sizing:border-box",
      "padding:32px",
      "background:#18322d",
      "color:#fffcf6",
      "font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
      "text-align:center",
    ].join(";");

    const shadow = host.attachShadow({ mode: "closed" });
    const panel = document.createElement("section");
    panel.setAttribute("aria-live", "assertive");
    panel.style.cssText = "width:100%;max-width:720px;max-height:90vh;overflow:auto";

    const title = document.createElement("strong");
    title.textContent = ct("Sunum perdesi açık");
    title.style.cssText = "display:block;font-size:28px;line-height:1.2;letter-spacing:-0.04em";

    const description = document.createElement("p");
    description.textContent = ct("Sohbetler ve yeni mesajlar gizli. Kilidi Perde menüsünden açabilirsiniz.");
    description.style.cssText = "margin:10px 0 0;color:#d1e3d9;font-size:15px;line-height:1.55";

    titleNode = title;
    descriptionNode = description;
    quote = document.createElement("p");
    quote.setAttribute("tabindex", "0");
    quote.style.cssText = "display:none;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;background:#fffcf6;color:#18322d;border-radius:14px;padding:24px;font-size:22px;line-height:1.6;margin:20px 0 0;max-height:65vh;overflow:auto";
    panel.append(title, description, quote);
    shadow.append(panel);
    document.documentElement.append(host);
    overlayHost = host;
    return host;
  }

  function setWhatsAppInteractionBlocked(blocked: boolean): void {
    const body = document.body;
    if (!body) {
      return;
    }

    if (blocked) {
      body.setAttribute("inert", "");
      body.dataset.perdeInertApplied = "true";
      return;
    }

    if (body.dataset.perdeInertApplied === "true") {
      body.removeAttribute("inert");
      delete body.dataset.perdeInertApplied;
    }
  }

  function dailyBlocked(): boolean {
    return document.documentElement.dataset.perdeDailyReady !== "true" ||
      document.documentElement.dataset.perdeDailyBlocked === "true";
  }
  function refreshCover(promote = false): void {
    const blocked = activeMode !== "unlocked" || dailyBlocked();
    const host = ensureOverlay();
    host.style.display = blocked ? "flex" : "none";
    host.setAttribute("aria-hidden", String(!blocked));
    setWhatsAppInteractionBlocked(blocked);
    if (!currentMessageId && titleNode && descriptionNode) {
      titleNode.textContent = activeMode === "locked" ? ct("Sunum perdesi açık") : ct("Koruma doğrulanıyor");
      descriptionNode.textContent = activeMode === "locked"
        ? ct("Sohbetler ve yeni mesajlar gizli. Kilidi Perde menüsünden açabilirsiniz.")
        : ct("İçerik kapalı tutuluyor. Perde menüsünden koruma durumunu denetleyebilirsiniz.");
    }
    // A native top-layer cover also works over fullscreen media. CSS hides the
    // page independently, including modal/popover backdrops, before this runs.
    try {
      if (host.matches(":popover-open") && (!blocked || promote)) host.hidePopover();
      if (blocked && !host.matches(":popover-open")) host.showPopover();
    } catch { /* The independent CSS cover remains closed. */ }
  }
  function watchBodyLifecycle(): void {
    if (bodyObserver) {
      return;
    }

    bodyObserver = new MutationObserver(() => {
      refreshCover();
    });

    bodyObserver.observe(document.documentElement, { childList: true, attributes: true,
      attributeFilter: ["data-perde-daily-ready", "data-perde-daily-blocked"] });
  }

  function isIncomingState(value: unknown): value is ProtectionState {
    if (typeof value !== "object" || value === null) {
      return false;
    }

    const candidate = value as Partial<ProtectionState>;
    return (
      candidate.schemaVersion === 1 &&
      (candidate.mode === "locked" || candidate.mode === "unlocked") &&
      typeof candidate.revision === "number" &&
      Number.isSafeInteger(candidate.revision) &&
      candidate.revision >= 0
    );
  }

  function clearQuote(blockReplay = true): void {
    clearTimeout(expiryTimer); expiryTimer = undefined;
    if (blockReplay) blockedMessageRevision = Math.max(blockedMessageRevision, appliedRevision);
    currentMessageId = null; expiresAt = 0;
    if (quote) { quote.textContent = ""; quote.style.display = "none"; }
    if (titleNode) titleNode.textContent = ct("Sunum perdesi açık");
    if (descriptionNode) descriptionNode.textContent = ct("Sohbetler ve yeni mesajlar gizli. Kilidi Perde menüsünden açabilirsiniz.");
  }
  function expireQuote(): void {
    if (!currentMessageId) return;
    if (Date.now() >= expiresAt) clearQuote();
    else {
      clearTimeout(expiryTimer);
      expiryTimer = setTimeout(expireQuote, Math.max(1, expiresAt - Date.now()));
    }
  }
  function displayQuote(value: unknown, state: ProtectionState): void {
    if (typeof value !== "object" || !value || state.mode !== "locked") { clearQuote(); return; }
    const message = value as Partial<ApprovedMessage>;
    if (typeof message.id !== "string" || typeof message.text !== "string" ||
      !message.text.trim() || message.text.length > MAX_TEXT || message.documentToken !== documentToken ||
      typeof message.expiresAt !== "number" || !Number.isFinite(message.expiresAt) ||
      message.expiresAt <= Date.now() || message.expiresAt > Date.now() + MAX_LIFETIME ||
      state.revision <= blockedMessageRevision) { clearQuote(); return; }
    clearTimeout(expiryTimer);
    currentMessageId = message.id;
    expiresAt = message.expiresAt;
    if (quote) { quote.textContent = message.text; quote.style.display = "block"; }
    if (titleNode) titleNode.textContent = ct("Onaylı mesaj");
    if (descriptionNode) descriptionNode.textContent = ct("Diğer içerikler perde altında. Metin en geç 5 dakika içinde kaldırılır.");
    expiryTimer = setTimeout(expireQuote, Math.max(0, expiresAt - Date.now()));
  }
  function acknowledgement(): StateAppliedReply | { applied: false } {
    expireQuote();
    if (activeMode === "booting" || (activeMode === "locked" && !overlayHost?.matches(":popover-open")))
      return { applied: false };
    return { applied: true, revision: appliedRevision, mode: activeMode as ProtectionMode,
      documentToken, appliedAt: lastAppliedAt, approvedMessageId: currentMessageId };
  }

  function applyState(state: ProtectionState, message?: ApprovedMessage): StateAppliedReply | { applied: false } {
    if (state.revision < appliedRevision) {
      return acknowledgement();
    }

    appliedRevision = state.revision;
    activeMode = state.mode;
    document.documentElement.dataset.perdeState = state.mode;

    refreshCover();
    watchBodyLifecycle();
    displayQuote(message, state);

    // DOM completion only, not a paint/compositor/receiver-frame confirmation.
    lastAppliedAt = Date.now();
    return acknowledgement();
  }

  chrome.runtime.onMessage.addListener((request: unknown, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (request && typeof request === "object" && "kind" in request) {
      expireQuote();
      if (request.kind === "GET_PRESENTATION_DOCUMENT") {
        sendResponse({ ok: true, presentationDocument: { version: 1, documentToken, mode: activeMode,
          revision: appliedRevision, approvedMessageId: currentMessageId } } satisfies RuntimeReply);
        return false;
      }
      if (request.kind === "READ_PRESENTATION_SELECTION") {
        const token = "documentToken" in request ? request.documentToken : undefined;
        const selected = activeMode === "unlocked" && !dailyBlocked() && token === documentToken ? window.getSelection()?.toString() ?? "" : "";
        sendResponse(selected.trim() && selected.length <= MAX_TEXT
          ? { ok: true, selection: selected.trim(), documentToken }
          : { ok: false, error: ct("Geçerli seçim yok. Kilitliyken metni elle yapıştırabilirsiniz.") });
        return false;
      }
    }
    if (
      typeof request === "object" &&
      request !== null &&
      "kind" in request &&
      request.kind === "APPLY_STATE" &&
      "state" in request &&
      isIncomingState(request.state)
    ) {
      stateGeneration++;
      sendResponse(applyState(request.state, "approvedMessage" in request ? request.approvedMessage as ApprovedMessage : undefined));
      return false;
    }

    return false;
  });

  function suspendDocument(): void {
    stateGeneration++;
    clearQuote();
    activeMode = "booting";
    document.documentElement.dataset.perdeState = "booting";
    refreshCover();
  }
  async function sendToWorker(request: RuntimeRequest): Promise<RuntimeReply> {
    // An orphaned content script can throw before sendMessage returns a
    // Promise. The async boundary converts that throw to a rejection too.
    return chrome.runtime.sendMessage(request);
  }
  function requestState(): void {
    const generation = stateGeneration;
    void sendToWorker({ kind: "GET_STATE" }).then((reply: RuntimeReply) => {
      if (generation === stateGeneration && reply?.ok && "state" in reply && isIncomingState(reply.state))
        applyState(reply.state);
    }).catch(() => { /* Stay covered until a current state is verified. */ });
  }
  window.addEventListener("pagehide", () => {
    // Cover before the browser stores its BFCache snapshot, not just on restore.
    suspendDocument();
    // Cleanup/cover above are local and must finish even if the old runtime
    // was invalidated by an extension reload. This notification is best effort.
    void sendToWorker({ kind: "PRESENTATION_DOCUMENT_CLOSED", documentToken }).catch(() => undefined);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      suspendDocument();
      requestState();
    }
  });
  document.addEventListener("visibilitychange", expireQuote);
  window.addEventListener("focus", expireQuote);
  document.addEventListener("fullscreenchange", () => refreshCover(true));
  document.addEventListener("toggle", (event) => {
    if (event.target !== overlayHost) refreshCover(true);
  }, true);
  refreshCover();
  globalThis.perdeLanguage?.onChange(() => {
    overlayHost?.setAttribute("aria-label", ct("WhatsApp Web sunum kilidi"));
    if (currentMessageId && titleNode && descriptionNode) {
      titleNode.textContent = ct("Onaylı mesaj");
      descriptionNode.textContent = ct("Diğer içerikler perde altında. Metin en geç 5 dakika içinde kaldırılır.");
    } else refreshCover();
  });
  watchBodyLifecycle();
  requestState();
})();

