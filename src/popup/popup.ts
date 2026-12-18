import { t, errorText } from "../locale/ui.js";
import { formatMeetTimingReport } from "../shared/meet-timing-report.js";
import { initZoomPanel } from "./zoom-panel.js";
import { initTeamsPanel } from "./teams-panel.js";
import { initPresentationPanel } from "./presentation-panel.js";
import { initDailyPanel } from "./daily-panel.js";
import { initPrivacyExtras } from "./privacy-extras.js";
import { initPinPanel } from "./pin-panel.js";
import { setOverview, showLockOverview, showMeetingOverview } from "./overview.js";
import { dailyActive } from "../shared/daily.js";

const statusBadge = getElement<HTMLSpanElement>("statusBadge");
const summary = getElement<HTMLParagraphElement>("summary");
const verification = getElement<HTMLDivElement>("verification");
const feedback = getElement<HTMLParagraphElement>("feedback");
const lockButton = getElement<HTMLButtonElement>("lockButton");
const unlockButton = getElement<HTMLButtonElement>("unlockButton");
const cancelUnlockButton = getElement<HTMLButtonElement>("cancelUnlockButton");
const unlockPinField = getElement("unlockPinField");
const unlockPin = getElement<HTMLInputElement>("unlockPin");
const meetToggle = getElement<HTMLInputElement>("meetToggle");
const meetStatus = getElement<HTMLParagraphElement>("meetStatus");
const meetJoinToggle = getElement<HTMLInputElement>("meetJoinToggle");
const meetJoinOptions = getElement<HTMLDivElement>("meetJoinOptions");
const meetJoinStatus = getElement<HTMLParagraphElement>("meetJoinStatus");
const refreshJoinButton = getElement<HTMLButtonElement>("refreshJoinButton");
const joinCheckFeedback = getElement<HTMLParagraphElement>("joinCheckFeedback");
const meetDiagnostics = getElement<HTMLDetailsElement>("meetDiagnostics");
const timingReport = getElement<HTMLPreElement>("meetTimingReport");
const refreshTimingButton = getElement<HTMLButtonElement>("refreshTimingButton");
const clearTimingButton = getElement<HTMLButtonElement>("clearTimingButton");

const MEET_ORIGIN_PATTERN = "https://meet.google.com/*";

let currentDaily: DailyStatus | null = null;
let currentState: ProtectionState | null = null;
let stateReadGeneration = 0;
let currentPresentation: PresentationStatus | undefined;
let lastLockCheck: { revision: number; result: VerificationResult } | undefined;
let awaitingUnlockConfirmation = false;
let pinEnabled = false;
let currentMeetStatus: MeetIntegrationStatus | null = null;
let meetBusy = false;
let joinCheckBusy = false;
let diagnosticsBusy = false;

async function requestStatus(kind: "GET_MEET_INTEGRATION" | "GET_STATE"): Promise<unknown> {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      chrome.runtime.sendMessage({ kind } satisfies RuntimeRequest),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error("Status timed out")), 5000);
      }),
    ]);
  } finally { clearTimeout(deadline); }
}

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
    timingReport.textContent = t("Ölçümler okunamadı. Manuel kilidi kontrol edin.");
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
  setOverview("lock", message, "", "off");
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
    verification.textContent = t("Açık WhatsApp Web sekmesi bulunamadı. Sonradan açılan sekmeler kilitli başlayacak.");
    return;
  }

  if (result.verifiedTabs !== result.totalTabs) {
    verification.hidden = false;
    verification.textContent = t`${result.totalTabs} sekmenin ${result.verifiedTabs} tanesi perdeyi doğruladı. Paylaşmadan önce yanıtsız sekmeleri kontrol edin.`;
    statusBadge.className = "status status--warning";
    statusBadge.textContent = t("Koruma doğrulanamadı");
    return;
  }

  verification.hidden = true;
  verification.textContent = "";
}

function render(result?: VerificationResult): void {
  if (!currentState) {
    setBusy(t("Kontrol ediliyor"));
    return;
  }

  const locked = currentState.mode === "locked";
  if (!locked) awaitingUnlockConfirmation = false;
  unlockPinField.hidden = !(locked && awaitingUnlockConfirmation && pinEnabled);
  if (unlockPinField.hidden) unlockPin.value = "";
  lockButton.hidden = locked;
  lockButton.disabled = locked;
  unlockButton.hidden = !locked;
  unlockButton.disabled = !locked;
  cancelUnlockButton.hidden = !awaitingUnlockConfirmation;

  if (locked) {
    statusBadge.className = "status";
    statusBadge.textContent = currentPresentation?.phase === "showing" ? t("Seçili metin gösteriliyor") : t("Kilitli");
    summary.textContent = awaitingUnlockConfirmation
      ? (currentPresentation?.captureBusy ? t("Paylaşım algılandı. Kilidi açarsanız WhatsApp izleyiciye görünebilir. Onaylıyor musunuz?")
        : t("Kilidi açmak WhatsApp içeriğini yeniden görünür yapar. Devam etmek istediğinizi onaylayın."))
      : t("Sunum kilidi açık. Yeni WhatsApp sekmeleri de kilitlenir.");
    unlockButton.textContent = awaitingUnlockConfirmation ? t("Evet, kilidi aç") : t("Kilidi aç");
  } else {
    const active = currentDaily && dailyActive(currentDaily.settings);
    const uncertain = !currentDaily || currentDaily.unavailableTabs > 0 || currentDaily.blockedTabs > 0 || currentDaily.partialTabs > 0;
    const onlyPartial = currentDaily && currentDaily.partialTabs > 0 && currentDaily.unavailableTabs === 0 &&
      currentDaily.blockedTabs === 0 && currentDaily.headerBlockedTabs === 0 && currentDaily.messageBlockedTabs === 0 && currentDaily.mediaBlockedTabs === 0 && currentDaily.composerBlockedTabs === 0 && currentDaily.searchBlockedTabs === 0 && currentDaily.infoBlockedTabs === 0;
    statusBadge.className = currentDaily?.hiddenItemsOnly ? "status status--info"
      : uncertain ? "status status--warning" : active ? "status" : "status status--off";
    statusBadge.textContent = onlyPartial ? t("Günlük koruma kısmi")
      : uncertain ? t("Günlük koruma doğrulanamadı") : active ? t("Günlük gizlilik") : t("Koruma kapalı");
    summary.textContent = active
      ? t("Sunum kilidi kapalı. Paylaşmadan önce tüm sayfayı kilitleyin.")
      : t("Sunum kilidi kapalı. Tüm WhatsApp sekmelerini kilitleyin.");
    lockButton.disabled = false;
  }

  if (!locked || lastLockCheck?.revision !== currentState.revision) lastLockCheck = undefined;
  if (locked && result) lastLockCheck = { revision: currentState.revision, result };
  const check = lastLockCheck?.result;
  describeVerification(check);
  showLockOverview(currentState.mode, currentPresentation, check);
  if (currentPresentation?.unverified) {
    statusBadge.className = "status status--warning";
    statusBadge.textContent = t("Koruma doğrulanamadı");
    verification.hidden = false;
    verification.textContent = t("Metin kaldırma veya perde uygulaması tüm sekmelerde doğrulanamadı. WhatsApp sekmelerini kontrol edin.");
  }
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
  const time = new Intl.DateTimeFormat(t("tr-TR"), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(event.receivedAt);

  const labels: Record<MeetingSignalType, string> = {
    "meeting-joined": t("Toplantıya katılım algılandı"),
    "capture-requested": t("Paylaşım isteği algılandı"),
    "capture-started": t("Ekran yakalama başladı"),
    "capture-error": t("Paylaşım iptal edildi veya hata oluştu"),
    "capture-ended": t("Ekran yakalama sona erdi"),
  };

  return `${labels[event.type]} (${time}).`;
}

function renderMeetIntegration(): void {
  showMeetingOverview("meet", currentMeetStatus, meetBusy || joinCheckBusy, currentMeetStatus?.openMeetTabs, currentMeetStatus?.readyMeetTabs);
  meetToggle.disabled = meetBusy || joinCheckBusy || currentMeetStatus === null;
  renderJoinOption();

  if (meetBusy) {
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent = t("Meet izni ve içerik betikleri güncelleniyor...");
    return;
  }

  if (!currentMeetStatus) {
    meetToggle.checked = false;
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent = t("Meet entegrasyonu doğrulanamadı.");
    return;
  }

  meetToggle.checked = currentMeetStatus.enabled;

  if (currentMeetStatus.reloadRequired) {
    meetStatus.className = "integration__status integration__status--warning";
    meetStatus.textContent =
      t("Açık Meet sekmesi erken yükleme betiğini doğrulamadı. Paylaşmadan önce Meet sekmesini yenileyin.");
    return;
  }

  if (currentMeetStatus.enabled && currentMeetStatus.scriptsRegistered) {
    const lastEvent = currentMeetStatus.lastEvent
      ? ` ${describeMeetEvent(currentMeetStatus.lastEvent)}`
      : "";
    meetStatus.className = "integration__status integration__status--success";
    meetStatus.textContent =
      t`Sinyal köprüsü hazır. İlk kare güvenliği henüz canlı test edilmedi.${lastEvent}`;
    return;
  }

  meetStatus.className = "integration__status";
  meetStatus.textContent = currentMeetStatus.permissionGranted
    ? t("Otomasyon kapalı. Meet site izni verilmiş; anahtarı açarak yeniden etkinleştirebilirsiniz.")
    : t("Kapalı. Anahtarı açtığınızda yalnızca meet.google.com için izin istenir.");
}

function renderJoinOption(): void {
  const active = currentMeetStatus?.enabled === true;
  meetJoinToggle.checked = currentMeetStatus?.lockOnJoin === true;
  meetJoinToggle.disabled = meetBusy || joinCheckBusy || !active;
  meetJoinOptions.classList.toggle("join-options--disabled", !active);
  refreshJoinButton.disabled = meetBusy || joinCheckBusy || (currentMeetStatus !== null && !active);
  refreshJoinButton.textContent = joinCheckBusy ? t("Denetleniyor…") : t("Durumu denetle");
  refreshJoinButton.setAttribute("aria-busy", String(joinCheckBusy));
  meetJoinStatus.className = "integration__status";
  if (!active) {
    meetJoinStatus.textContent = t("Google Meet otomatik koruması açıldığında kullanılabilir. Tercihiniz saklanır.");
  } else if (!currentMeetStatus?.lockOnJoin) {
    meetJoinStatus.textContent = t("Kapalı. WhatsApp yalnızca paylaşım isteğinde otomatik kilitlenir.");
  } else if (currentMeetStatus.reloadRequired || !currentMeetStatus.scriptsRegistered) {
    meetJoinStatus.className += " integration__status--warning";
    meetJoinStatus.textContent = t("Katılım gözlemcisi doğrulanamadı. Meet sekmesini yenileyip durumu denetleyin.");
  } else if (currentMeetStatus.joinDetection.unverifiedTabs > 0) {
    meetJoinStatus.className += " integration__status--warning";
    const result = currentMeetStatus.joinDetection;
    const messages: string[] = [];
    if (result.unavailableTabs > 0) messages.push(t`${result.unavailableTabs} Meet sekmesinde katılım gözlemcisi yanıt vermedi veya etkin değil. Meet sekmesini yenileyin.`);
    if (result.unknownTabs > 0) messages.push(t`${result.unknownTabs} Meet sekmesinde görüşme kontrolleri tanınamadı. Katıldıysanız manuel kilidi kullanın.`);
    if (result.pendingTabs > 0) messages.push(t`${result.pendingTabs} sekmede katılım algılandı; kilit yanıtı bekleniyor. Biraz sonra tekrar denetleyin.`);
    if (result.failedTabs > 0) messages.push(t`${result.failedTabs} sekmede katılım algılandı ancak WhatsApp kilidi doğrulanamadı. Manuel kilidi kontrol edin.`);
    meetJoinStatus.textContent = messages.join(" ") || t("Katılım doğrulanamadı. Meet sekmesini yenileyip tekrar denetleyin.");
  } else if (currentMeetStatus.joinDetection.joinedTabs > 0) {
    meetJoinStatus.textContent = t`${currentMeetStatus.joinDetection.joinedTabs} sekmede katılım algılandı ve erken kilit uygulandı. Güncel kilit durumu üstte gösterilir.`;
  } else {
    meetJoinStatus.textContent = t("Açık. Toplantıya katılım bekleniyor; hazırlık ekranında kilitlenmez.");
  }
}

async function checkJoinStatus(): Promise<void> {
  if (joinCheckBusy || meetBusy) return;
  joinCheckBusy = true;
  joinCheckFeedback.textContent = t("Meet katılımı ve WhatsApp kilidi denetleniyor…");
  renderMeetIntegration();
  try {
    const meetOk = await refreshMeetIntegration();
    // Checking Meet may itself trigger the join lock. Read state afterwards.
    const stateOk = await refreshState();
    joinCheckFeedback.textContent = meetOk && stateOk
      ? t`Denetim tamamlandı (${new Intl.DateTimeFormat(t("tr-TR"), {
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }).format(Date.now())}). Sonuç yukarıda gösteriliyor.`
      : t("Denetim tamamlanamadı. Tekrar deneyin; sürerse uzantıyı ve Meet sekmesini yenileyin.");
  } finally {
    joinCheckBusy = false;
    renderMeetIntegration();
  }
}

async function updateJoinOption(enabled: boolean): Promise<void> {
  meetBusy = true;
  renderMeetIntegration();
  try {
    const reply: unknown = await chrome.runtime.sendMessage({
      kind: "SET_MEET_JOIN_LOCK", enabled,
    } satisfies RuntimeRequest);
    if (!isMeetReply(reply)) throw new Error("Join setting failed");
    currentMeetStatus = reply.meet;
    feedback.textContent = enabled
      ? t("Katılım kilidi açıldı. Zaten görüşmedeyseniz, tanındığında bir kez kilit uygulanır.") : t("Katılım kilidi kapatıldı; mevcut perde korunur.");
    await refreshState();
  } catch {
    feedback.textContent = t("Katılım ayarı kaydedilemedi. Meet durumunu denetleyin.");
    await refreshMeetIntegration();
  } finally {
    meetBusy = false;
    renderMeetIntegration();
  }
}

async function refreshMeetIntegration(): Promise<boolean> {
  try {
    const reply = await requestStatus("GET_MEET_INTEGRATION");

    if (!isMeetReply(reply)) {
      throw new Error("Unexpected response");
    }

    currentMeetStatus = reply.meet;
    return true;
  } catch {
    currentMeetStatus = null;
    return false;
  } finally {
    renderMeetIntegration();
  }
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
        feedback.textContent = t("Google Meet izni verilmedi. Manuel kilit kullanılmaya devam edebilir.");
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
    feedback.textContent = t("Meet entegrasyonu güncellenemedi. Manuel kilidi kullanın.");
    await refreshMeetIntegration();
  } finally {
    meetBusy = false;
    renderMeetIntegration();
  }
}

async function setMode(mode: ProtectionMode): Promise<void> {
  stateReadGeneration++;
  setBusy(mode === "locked" ? t("Kilit uygulanıyor") : t("Kilit açılıyor"));

  try {
    const message = {
      kind: "SET_PROTECTION_MODE",
      mode,
      ...(mode === "unlocked" && currentState ? { expectedRevision: currentState.revision } : {}),
      ...(mode === "unlocked" && pinEnabled ? { pin: unlockPin.value } : {}),
    } satisfies RuntimeRequest;
    unlockPin.value = "";
    const reply: RuntimeReply = await chrome.runtime.sendMessage(message);
    if (!reply.ok && mode === "unlocked") {
      awaitingUnlockConfirmation = reply.pinRequired === true;
      if (reply.pinRequired) pinEnabled = true;
      await refreshState();
      feedback.textContent = errorText(reply.error);
      if (!unlockPinField.hidden) unlockPin.focus();
      return;
    }

    if (!isStateReply(reply)) {
      throw new Error("Unexpected response");
    }

    if (currentState && reply.state.revision < currentState.revision) return;
    stateReadGeneration++;
    currentState = reply.state;
    currentPresentation = reply.presentation;
    awaitingUnlockConfirmation = false;
    render(reply.verification);
  } catch {
    feedback.textContent = t("İşlem tamamlanamadı. Popup'ı yeniden açıp koruma durumunu kontrol edin.");
    await refreshState();
  }
}

async function refreshState(): Promise<boolean> {
  const generation = ++stateReadGeneration;
  try {
    const reply = await requestStatus("GET_STATE");
    if (!isStateReply(reply)) {
      throw new Error("Unexpected response");
    }

    if (generation !== stateReadGeneration || (currentState && reply.state.revision < currentState.revision))
      return currentState !== null;
    currentState = reply.state;
    currentPresentation = reply.presentation;
    render();
    return true;
  } catch {
    if (generation !== stateReadGeneration) return currentState !== null;
    currentState = null;
    setBusy(t("Durum bilinmiyor"));
    setOverview("lock", t("Durum okunamadı"), t("Sunum durumunu yeniden denetleyin."), "warning");
    statusBadge.className = "status status--warning";
    feedback.textContent = t("Koruma durumu okunamadı. Paylaşıma başlamayın.");
    return false;
  }
}

lockButton.addEventListener("click", () => {
  void setMode("locked");
});

unlockButton.addEventListener("click", () => {
  if (!awaitingUnlockConfirmation) {
    awaitingUnlockConfirmation = true;
    render();
    if (!unlockPinField.hidden) unlockPin.focus();
    return;
  }

  void setMode("unlocked");
});

unlockPin.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing && !unlockButton.disabled && !unlockPinField.hidden) unlockButton.click();
});

cancelUnlockButton.addEventListener("click", () => {
  awaitingUnlockConfirmation = false;
  render();
});

meetToggle.addEventListener("change", () => {
  void updateMeetIntegration(meetToggle.checked);
});

meetJoinToggle.addEventListener("change", () => { void updateJoinOption(meetJoinToggle.checked); });
refreshJoinButton.addEventListener("click", () => {
  void checkJoinStatus();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if ((area === "local" && "perde.protectionState" in changes) ||
      (area === "session" && "perde.presentation.unverified" in changes)) void refreshState();
});

void refreshMeetIntegration().then(() => refreshState());
initZoomPanel(refreshState);
initTeamsPanel(refreshState);
initPresentationPanel(refreshState);
initPrivacyExtras();
initPinPanel(enabled => {
  pinEnabled = enabled;
  if (awaitingUnlockConfirmation) render();
});
initDailyPanel((value) => {
  currentDaily = value;
  // A daily response must not erase a failed full-curtain acknowledgement.
  if (currentState?.mode === "unlocked") render();
});

meetDiagnostics.addEventListener("toggle", () => {
  if (meetDiagnostics.open) void refreshDiagnostics();
});
refreshTimingButton.addEventListener("click", () => { void refreshDiagnostics(); });
clearTimingButton.addEventListener("click", () => { void refreshDiagnostics(true); });

