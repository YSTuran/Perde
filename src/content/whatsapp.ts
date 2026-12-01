(() => {
  const OVERLAY_HOST_ID = "perde-protection-root";
  const documentToken = crypto.randomUUID();
  let lastAppliedAt = 0;
  let appliedRevision = -1;
  let activeMode: ProtectionMode | "booting" = "booting";
  let overlayHost: HTMLDivElement | null = null;
  let bodyObserver: MutationObserver | null = null;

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
    host.setAttribute("role", "dialog");
    host.setAttribute("aria-modal", "true");
    host.setAttribute("aria-label", "WhatsApp Web sunum kilidi");
    host.style.cssText = [
      "all:initial",
      "position:fixed",
      "inset:0",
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
    panel.style.cssText = "max-width:520px";

    const title = document.createElement("strong");
    title.textContent = "Sunum perdesi açık";
    title.style.cssText = "display:block;font-size:28px;line-height:1.2;letter-spacing:-0.04em";

    const description = document.createElement("p");
    description.textContent = "Sohbetler ve yeni mesajlar gizli. Kilidi Perde menüsünden açabilirsiniz.";
    description.style.cssText = "margin:10px 0 0;color:#d1e3d9;font-size:15px;line-height:1.55";

    panel.append(title, description);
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

  function watchBodyLifecycle(): void {
    if (bodyObserver) {
      return;
    }

    bodyObserver = new MutationObserver(() => {
      if (activeMode !== "unlocked") {
        setWhatsAppInteractionBlocked(true);
      }
    });

    bodyObserver.observe(document.documentElement, { childList: true });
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

  function applyState(state: ProtectionState): StateAppliedReply {
    if (state.revision < appliedRevision) {
      return {
        applied: true, revision: appliedRevision, mode: activeMode as ProtectionMode,
        documentToken, appliedAt: lastAppliedAt,
      };
    }

    appliedRevision = state.revision;
    activeMode = state.mode;
    document.documentElement.dataset.perdeState = state.mode;

    const host = ensureOverlay();
    const locked = state.mode === "locked";
    host.style.display = locked ? "flex" : "none";
    host.setAttribute("aria-hidden", String(!locked));
    setWhatsAppInteractionBlocked(locked);
    watchBodyLifecycle();

    // DOM completion only, not a paint/compositor/receiver-frame confirmation.
    lastAppliedAt = Date.now();
    return { applied: true, revision: state.revision, mode: state.mode, documentToken, appliedAt: lastAppliedAt };
  }

  chrome.runtime.onMessage.addListener((request: unknown, _sender, sendResponse) => {
    if (
      typeof request === "object" &&
      request !== null &&
      "kind" in request &&
      request.kind === "APPLY_STATE" &&
      "state" in request &&
      isIncomingState(request.state)
    ) {
      sendResponse(applyState(request.state));
      return false;
    }

    return false;
  });

  void chrome.runtime
    .sendMessage({ kind: "GET_STATE" } satisfies RuntimeRequest)
    .then((reply: unknown) => {
      if (
        typeof reply === "object" &&
        reply !== null &&
        "ok" in reply &&
        reply.ok === true &&
        "state" in reply &&
        isIncomingState(reply.state)
      ) {
        applyState(reply.state);
      }
    })
    .catch(() => {
      // Fail closed: the bootstrap cover remains visible until state is verified.
    });
})();

