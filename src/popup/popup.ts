export {};

const statusBadge = getElement<HTMLSpanElement>("statusBadge");
const summary = getElement<HTMLParagraphElement>("summary");
const verification = getElement<HTMLDivElement>("verification");
const feedback = getElement<HTMLParagraphElement>("feedback");
const lockButton = getElement<HTMLButtonElement>("lockButton");
const unlockButton = getElement<HTMLButtonElement>("unlockButton");
const cancelUnlockButton = getElement<HTMLButtonElement>("cancelUnlockButton");

let currentState: ProtectionState | null = null;
let awaitingUnlockConfirmation = false;

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing popup element: ${id}`);
  }
  return element as T;
}

function setBusy(message: string): void {
  lockButton.disabled = true;
  unlockButton.disabled = true;
  statusBadge.className = "status status--pending";
  statusBadge.textContent = message;
  feedback.textContent = "";
}

function describeVerification(result: VerificationResult | undefined): void {
  if (!result || currentState?.mode !== "locked") {
    verification.hidden = true;
    verification.textContent = "";
    return;
  }

  if (result.totalTabs === 0) {
    verification.hidden = false;
    verification.textContent = "Açık WhatsApp Web sekmesi bulunamadı. Sonradan açılan sekmeler kilitli başlayacak.";
    return;
  }

  if (result.verifiedTabs !== result.totalTabs) {
    verification.hidden = false;
    verification.textContent = `${result.totalTabs} sekmenin ${result.verifiedTabs} tanesi perdeyi doğruladı. Paylaşmadan önce yanıtsız sekmeleri kontrol edin.`;
    statusBadge.className = "status status--warning";
    statusBadge.textContent = "Koruma doğrulanamadı";
    return;
  }

  verification.hidden = true;
  verification.textContent = "";
}

function render(result?: VerificationResult): void {
  if (!currentState) {
    setBusy("Kontrol ediliyor");
    return;
  }

  const locked = currentState.mode === "locked";
  lockButton.hidden = locked;
  lockButton.disabled = locked;
  unlockButton.hidden = !locked;
  unlockButton.disabled = !locked;
  cancelUnlockButton.hidden = !awaitingUnlockConfirmation;

  if (locked) {
    statusBadge.className = "status";
    statusBadge.textContent = "Kilitli";
    summary.textContent = awaitingUnlockConfirmation
      ? "Kilidi açmak WhatsApp içeriğini yeniden görünür yapar. Devam etmek istediğinizi onaylayın."
      : "Sunum perdesi açık. Yeni ve yenilenen WhatsApp Web sekmeleri de kapalı kalır.";
    unlockButton.textContent = awaitingUnlockConfirmation ? "Evet, kilidi aç" : "Kilidi aç";
  } else {
    statusBadge.className = "status status--off";
    statusBadge.textContent = "Koruma kapalı";
    summary.textContent = "Sunumdan önce tüm WhatsApp Web sekmelerini opak perdeyle kapatın.";
    lockButton.disabled = false;
  }

  describeVerification(result);
}

function isStateReply(value: unknown): value is Extract<RuntimeReply, { ok: true; state: ProtectionState }> {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === true &&
    "state" in value
  );
}

async function setMode(mode: ProtectionMode): Promise<void> {
  setBusy(mode === "locked" ? "Kilit uygulanıyor" : "Kilit açılıyor");

  try {
    const reply: unknown = await chrome.runtime.sendMessage({
      kind: "SET_PROTECTION_MODE",
      mode,
    } satisfies RuntimeRequest);

    if (!isStateReply(reply)) {
      throw new Error("Unexpected response");
    }

    currentState = reply.state;
    awaitingUnlockConfirmation = false;
    render(reply.verification);
  } catch {
    feedback.textContent = "İşlem tamamlanamadı. Popup'ı yeniden açıp koruma durumunu kontrol edin.";
    await refreshState();
  }
}

async function refreshState(): Promise<void> {
  try {
    const reply: unknown = await chrome.runtime.sendMessage({ kind: "GET_STATE" } satisfies RuntimeRequest);
    if (!isStateReply(reply)) {
      throw new Error("Unexpected response");
    }

    currentState = reply.state;
    render();
  } catch {
    currentState = null;
    setBusy("Durum bilinmiyor");
    statusBadge.className = "status status--warning";
    feedback.textContent = "Koruma durumu okunamadı. Paylaşıma başlamayın.";
  }
}

lockButton.addEventListener("click", () => {
  void setMode("locked");
});

unlockButton.addEventListener("click", () => {
  if (!awaitingUnlockConfirmation) {
    awaitingUnlockConfirmation = true;
    render();
    return;
  }

  void setMode("unlocked");
});

cancelUnlockButton.addEventListener("click", () => {
  awaitingUnlockConfirmation = false;
  render();
});

void refreshState();

