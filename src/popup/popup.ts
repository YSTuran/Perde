import { formatMeetTimingReport } from "../shared/meet-timing-report.js";

const statusBadge = getElement<HTMLSpanElement>("statusBadge");
const summary = getElement<HTMLParagraphElement>("summary");
const verification = getElement<HTMLDivElement>("verification");
const feedback = getElement<HTMLParagraphElement>("feedback");
const lockButton = getElement<HTMLButtonElement>("lockButton");
const unlockButton = getElement<HTMLButtonElement>("unlockButton");
const cancelUnlockButton = getElement<HTMLButtonElement>("cancelUnlockButton");
const meetToggle = getElement<HTMLInputElement>("meetToggle");
const meetStatus = getElement<HTMLParagraphElement>("meetStatus");
const meetDiagnostics = getElement<HTMLDetailsElement>("meetDiagnostics");
const timingReport = getElement<HTMLPreElement>("meetTimingReport");
const refreshTimingButton = getElement<HTMLButtonElement>("refreshTimingButton");
const clearTimingButton = getElement<HTMLButtonElement>("clearTimingButton");

const MEET_ORIGIN_PATTERN = "https://meet.google.com/*";

let currentState: ProtectionState | null = null;
let awaitingUnlockConfirmation = false;
let currentMeetStatus: MeetIntegrationStatus | null = null;
let meetBusy = false;
let diagnosticsBusy = false;

async function refreshDiagnostics(clear = false): Promise<void> {
  if (diagnosticsBusy) return;
  diagnosticsBusy = true;
  refreshTimingButton.disabled = true;
  clearTimingButton.disabled = true;
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({
      kind: clear ? "CLEAR_MEET_DIAGNOSTICS" : "GET_MEET_DIAGNOSTICS",
    } satisfies RuntimeRequest);
    if (!reply.ok || !("diagnostics" in reply)) throw new Error("Missing diagnostics");
    timingReport.textContent = formatMeetTimingReport(reply.diagnostics.records);
  } catch {
    timingReport.textContent = "Ölçümler okunamadı. Manuel kilidi kontrol edin.";
  } finally {
    diagnosticsBusy = false;
    refreshTimingButton.disabled = false;
    clearTimingButton.disabled = false;
  }
}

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

function isMeetReply(
  value: unknown,
): value is Extract<RuntimeReply, { ok: true; meet: MeetIntegrationStatus }> {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    value.ok === true &&
    "meet" in value
  );
}

function describeMeetEvent(event: MeetLastEvent): string {
  const time = new Intl.DateTimeFormat("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(event.receivedAt);

  const labels: Record<MeetingSignalType, string> = {
    "capture-requested": "Paylaşım isteği algılandı",
    "capture-started": "Ekran yakalama başladı",
    "capture-error": "Paylaşım iptal edildi veya hata oluştu",
    "capture-ended": "Ekran yakalama sona erdi",
  };

  return `${labels[event.type]} (${time}).`;
}

function renderMeetIntegration(): void {
  meetToggle.disabled = meetBusy || currentMeetStatus === null;

  if (meetBusy) {
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent = "Meet izni ve içerik betikleri güncelleniyor...";
    return;
  }

  if (!currentMeetStatus) {
    meetToggle.checked = false;
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent = "Meet entegrasyonu doğrulanamadı.";
    return;
  }

  meetToggle.checked = currentMeetStatus.enabled;

  if (currentMeetStatus.reloadRequired) {
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent =
      "Açık Meet sekmesi erken yükleme betiğini doğrulamadı. Paylaşmadan önce Meet sekmesini yenileyin.";
    return;
  }

  if (currentMeetStatus.enabled && currentMeetStatus.scriptsRegistered) {
    const lastEvent = currentMeetStatus.lastEvent
      ? ` ${describeMeetEvent(currentMeetStatus.lastEvent)}`
      : "";
    meetStatus.className = "integration__status integration__status--success";
    meetStatus.textContent =
      `Sinyal köprüsü hazır. İlk kare güvenliği henüz canlı test edilmedi.${lastEvent}`;
    return;
  }

  meetStatus.className = "integration__status";
  meetStatus.textContent = currentMeetStatus.permissionGranted
    ? "Otomasyon kapalı. Meet site izni verilmiş; anahtarı açarak yeniden etkinleştirebilirsiniz."
    : "Kapalı. Anahtarı açtığınızda yalnızca meet.google.com için izin istenir.";
}

async function refreshMeetIntegration(): Promise<void> {
  try {
    const reply: unknown = await chrome.runtime.sendMessage({
      kind: "GET_MEET_INTEGRATION",
    } satisfies RuntimeRequest);

    if (!isMeetReply(reply)) {
      throw new Error("Unexpected response");
    }

    currentMeetStatus = reply.meet;
  } catch {
    currentMeetStatus = null;
  }

  renderMeetIntegration();
}

async function updateMeetIntegration(enabled: boolean): Promise<void> {
  meetBusy = true;
  renderMeetIntegration();

  try {
    if (enabled) {
      const permissionGranted = await chrome.permissions.request({
        origins: [MEET_ORIGIN_PATTERN],
      });

      if (!permissionGranted) {
        feedback.textContent = "Google Meet izni verilmedi. Manuel kilit kullanılmaya devam edebilir.";
        await refreshMeetIntegration();
        return;
      }
    }

    const reply: unknown = await chrome.runtime.sendMessage({
      kind: "SET_MEET_INTEGRATION",
      enabled,
    } satisfies RuntimeRequest);

    if (!isMeetReply(reply)) {
      throw new Error("Unexpected response");
    }

    currentMeetStatus = reply.meet;

    if (!enabled) {
      await chrome.permissions.remove({ origins: [MEET_ORIGIN_PATTERN] });
      await refreshMeetIntegration();
    }
  } catch {
    feedback.textContent = "Meet entegrasyonu güncellenemedi. Manuel kilidi kullanın.";
    await refreshMeetIntegration();
  } finally {
    meetBusy = false;
    renderMeetIntegration();
  }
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

meetToggle.addEventListener("change", () => {
  void updateMeetIntegration(meetToggle.checked);
});

void Promise.all([refreshState(), refreshMeetIntegration()]);

meetDiagnostics.addEventListener("toggle", () => {
  if (meetDiagnostics.open) void refreshDiagnostics();
});
refreshTimingButton.addEventListener("click", () => { void refreshDiagnostics(); });
clearTimingButton.addEventListener("click", () => { void refreshDiagnostics(true); });

