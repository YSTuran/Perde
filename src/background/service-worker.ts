import { chatDigits } from "../shared/chat-number.js";
import { ProtectionStore } from "./protection-store.js";
import {
  isMeetPageUrl,
  isMeetingSignal,
} from "../shared/meeting-signal.js";
import {
  disableMeetAfterPermissionRemoval,
  forgetMeetBridge,
  getMeetIntegrationStatus,
  includesMeetOrigin,
  isMeetIntegrationEnabled,
  markMeetBridgeReady,
  reconcileMeetIntegration,
  setMeetIntegrationEnabled,
  setMeetJoinLockEnabled,
} from "./meet-integration.js";
import { handleMeetingSignal } from "./meeting-handler.js";
import { getMeetDiagnostics, clearMeetDiagnostics } from "./meet-diagnostics.js";
import { forgetJoinDocument } from "./meet-join-once.js";
import { isTrustedZoomContentScript } from "../shared/zoom.js";
import { getZoomIntegrationStatus, setZoomIntegrationEnabled, setZoomJoinLockEnabled,
  reconcileZoomIntegration, markZoomBridgeReady, forgetZoomBridge, isZoomIntegrationEnabled } from "./zoom-integration.js";
import { getZoomDiagnostics, clearZoomDiagnostics } from "./zoom-diagnostics.js";
import { isTrustedTeamsContentScript } from "../shared/teams.js";
import { getTeamsIntegrationStatus, setTeamsIntegrationEnabled, setTeamsJoinLockEnabled,
  reconcileTeamsIntegration, markTeamsBridgeReady, forgetTeamsBridge, isTeamsIntegrationEnabled } from "./teams-integration.js";
import { getTeamsDiagnostics, clearTeamsDiagnostics } from "./teams-diagnostics.js";

import { PresentationController, PRESENTATION_ALARM } from "./presentation.js";
import { isWhatsAppUrl } from "../shared/presentation.js";

import { getDailyStatus, getDailyStructures, readDaily, setDailySettings } from "./daily.js";
import { resetPreferences } from "./reset-preferences.js";
import { IdleLock } from "./idle-lock.js";
import { authorizePin, enablePin, pinEnabled, withPin } from "./pin.js";

const protectionStore = new ProtectionStore();
const readState = (): Promise<ProtectionState> => protectionStore.read();
const transitionTo = (mode: ProtectionMode, force = false): Promise<ProtectionState> => protectionStore.transition(mode, force);

async function broadcastState(state: ProtectionState): Promise<VerificationResult> {
  return (await presentation.deliver(state)).verification;
}

function isSetupPage(sender: chrome.runtime.MessageSender): boolean {
  return sender.id === chrome.runtime.id && sender.url?.split("#", 1)[0] === chrome.runtime.getURL("setup/setup.html") &&
    (sender.frameId === 0 || sender.frameId === undefined) &&
    (sender.documentLifecycle === undefined || sender.documentLifecycle === "active");
}

function isTrustedExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    sender.tab === undefined &&
    sender.url === chrome.runtime.getURL("") + "popup/popup.html"
  );
}

function isTrustedMeetContentScript(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    sender.tab?.id !== undefined &&
    sender.frameId === 0 &&
    typeof sender.documentId === "string" && sender.documentId.length > 0 &&
    (sender.documentLifecycle === undefined || sender.documentLifecycle === "active") &&
    isMeetPageUrl(sender.url) && isMeetPageUrl(sender.tab.url)
  );
}

const presentation = new PresentationController({ readState, transition: transitionTo });
let protectionTail: Promise<void> = Promise.resolve();
function serializeProtection<T>(action: () => Promise<T>): Promise<T> {
  const next = protectionTail.then(action);
  protectionTail = next.then(() => undefined, () => undefined);
  return next;
}
const idleLock = new IdleLock(() => serializeProtection(() => presentation.lockEmpty()));
function trustedWhatsApp(sender: chrome.runtime.MessageSender): boolean {
  return sender.id === chrome.runtime.id && sender.tab?.id !== undefined && sender.frameId === 0 &&
    isWhatsAppUrl(sender.url) && isWhatsAppUrl(sender.tab.url) &&
    (sender.documentLifecycle === undefined || sender.documentLifecycle === "active");
}

async function handleRequest(
  request: unknown,
  sender: chrome.runtime.MessageSender,
): Promise<RuntimeReply> {
  if (typeof request !== "object" || request === null || !("kind" in request)) {
    return { ok: false, error: "Gecersiz istek." };
  }

  const message = request as Partial<RuntimeRequest>;

  if (message.kind === "RESET_PREFERENCES") {
    if (!isSetupPage(sender)) return { ok: false, error: "Tercihler yalnızca Perde ayarlarından sıfırlanabilir." };
    return resetPreferences(idleLock);
  }

  if (message.kind === "GET_PIN_STATUS" || message.kind === "ENABLE_PIN" ||
      message.kind === "DISABLE_PIN" || message.kind === "RECOVER_PIN") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "PIN yalnızca Perde menüsünden yönetilebilir." };
    return withPin(async (): Promise<RuntimeReply> => {
      try {
        switch (message.kind) {
          case "ENABLE_PIN": await enablePin(message.pin, message.recovery); break;
          case "DISABLE_PIN": await authorizePin(message.pin, "disable"); break;
          case "RECOVER_PIN": await authorizePin(message.recovery, "recover"); break;
        }
        return { ok: true, pinEnabled: await pinEnabled() };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "PIN ayarı okunamadı." };
      }
    });
  }

  if (message.kind === "GET_CHAT_AVAILABILITY" || message.kind === "OPEN_NUMBER_CHAT") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Bu araç yalnızca Perde menüsünden kullanılabilir." };
    if (message.kind === "GET_CHAT_AVAILABILITY")
      return { ok: true, chatAvailable: await serializeProtection(() => presentation.allowsNumberChat()) };
    const digits = chatDigits("number" in message ? message.number : undefined);
    if (!digits) return { ok: false, error: "Geçerli bir uluslararası numara girin." };
    const opening = await serializeProtection(async () => {
      if (!(await presentation.allowsNumberChat())) return null;
      // Start navigation in queue order, without delaying an emergency lock on its completion.
      return { tab: chrome.tabs.create({ url: "https://wa.me/" + digits }) };
    });
    if (!opening) return { ok: false, error: "Kilit, önizleme veya ekran paylaşımı sırasında sohbet açılamaz." };
    try { await opening.tab; }
    catch { return { ok: false, error: "WhatsApp bağlantısı açılamadı." }; }
    return { ok: true, chatOpened: true };
  }

  if (message.kind === "GET_DAILY_STRUCTURE") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Geçersiz kaynak." };
    return { ok: true, dailyStructures: await getDailyStructures() };
  }

  if (message.kind === "GET_IDLE_SETTINGS" || message.kind === "SET_IDLE_SETTINGS") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Ayar yalnızca eklenti arayüzünden değiştirilebilir." };
    try {
      if (message.kind === "SET_IDLE_SETTINGS") registerIdleListener();
      return { ok: true, idle: message.kind === "GET_IDLE_SETTINGS" ? await idleLock.get()
        : await idleLock.set("settings" in message ? message.settings : undefined) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Hareketsizlik ayarı güncellenemedi." };
    }
  }

  if (message.kind === "GET_ZOOM_INTEGRATION" || message.kind === "SET_ZOOM_INTEGRATION" ||
    message.kind === "SET_ZOOM_JOIN_LOCK" || message.kind === "GET_ZOOM_DIAGNOSTICS" || message.kind === "CLEAR_ZOOM_DIAGNOSTICS") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Zoom ayarları yalnızca eklenti arayüzünden yönetilebilir." };
    if (message.kind === "GET_ZOOM_DIAGNOSTICS" || message.kind === "CLEAR_ZOOM_DIAGNOSTICS") {
      if (message.kind === "CLEAR_ZOOM_DIAGNOSTICS") await clearZoomDiagnostics();
      return { ok: true, diagnostics: await getZoomDiagnostics() };
    }
    if (message.kind === "GET_ZOOM_INTEGRATION") return { ok: true, zoom: await getZoomIntegrationStatus() };
    if (!("enabled" in message) || typeof message.enabled !== "boolean") return { ok: false, error: "Geçersiz Zoom ayarı." };
    return { ok: true, zoom: message.kind === "SET_ZOOM_INTEGRATION"
      ? await setZoomIntegrationEnabled(message.enabled) : await setZoomJoinLockEnabled(message.enabled) };
  }

  if (message.kind === "ZOOM_BRIDGE_READY") {
    if (!isTrustedZoomContentScript(sender) || !(await isZoomIntegrationEnabled())) {
      return { ok: false, error: "Doğrulanmamış Zoom köprüsü." };
    }
    await markZoomBridgeReady({ tabId: sender.tab!.id!, frameId: sender.frameId!, documentId: sender.documentId! });
    return { ok: true, bridgeRegistered: true };
  }

  if (message.kind === "GET_TEAMS_INTEGRATION" || message.kind === "SET_TEAMS_INTEGRATION" ||
    message.kind === "SET_TEAMS_JOIN_LOCK" || message.kind === "GET_TEAMS_DIAGNOSTICS" || message.kind === "CLEAR_TEAMS_DIAGNOSTICS") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Teams ayarları yalnızca eklenti arayüzünden yönetilebilir." };
    if (message.kind === "GET_TEAMS_DIAGNOSTICS" || message.kind === "CLEAR_TEAMS_DIAGNOSTICS") {
      if (message.kind === "CLEAR_TEAMS_DIAGNOSTICS") await clearTeamsDiagnostics();
      return { ok: true, diagnostics: await getTeamsDiagnostics() };
    }
    if (message.kind === "GET_TEAMS_INTEGRATION") return { ok: true, teams: await getTeamsIntegrationStatus() };
    if (!("enabled" in message) || typeof message.enabled !== "boolean") return { ok: false, error: "Geçersiz Teams ayarı." };
    return { ok: true, teams: message.kind === "SET_TEAMS_INTEGRATION"
      ? await setTeamsIntegrationEnabled(message.enabled) : await setTeamsJoinLockEnabled(message.enabled) };
  }

  if (message.kind === "TEAMS_BRIDGE_READY") {
    if (!isTrustedTeamsContentScript(sender) || !(await isTeamsIntegrationEnabled())) {
      return { ok: false, error: "Doğrulanmamış Teams köprüsü." };
    }
    await markTeamsBridgeReady({ tabId: sender.tab!.id!, frameId: sender.frameId!, documentId: sender.documentId! });
    return { ok: true, bridgeRegistered: true };
  }

  if (message.kind === "GET_DAILY_SETTINGS") {
    if (!isTrustedExtensionPage(sender) && !trustedWhatsApp(sender) && !isSetupPage(sender)) return { ok: false, error: "Geçersiz kaynak." };
    return { ok: true, dailySettings: await readDaily() };
  }
  if (message.kind === "GET_DAILY_STATUS" || message.kind === "SET_DAILY_SETTINGS") {
    if (!isTrustedExtensionPage(sender) && !(message.kind === "SET_DAILY_SETTINGS" && isSetupPage(sender)))
      return { ok: false, error: "Günlük profil yalnızca Perde arayüzünden değiştirilebilir." };
    try {
      return { ok: true, daily: message.kind === "GET_DAILY_STATUS" ? await getDailyStatus()
        : await setDailySettings("profile" in message ? message.profile : undefined, "masks" in message ? message.masks : undefined,
          "expectedRevision" in message ? message.expectedRevision : undefined) };
    } catch {
      return { ok: false, error: "Günlük ayar doğrulanamadı. Kapalı veya desteklenen bir profil seçip tekrar deneyin." };
    }
  }

  if (message.kind === "GET_STATE") {
    if (isTrustedExtensionPage(sender)) {
      const status = await presentation.inspectStatus(serializeProtection);
      return { ok: true, state: await readState(), presentation: status };
    }
    return { ok: true, state: await readState() };
  }

  // Target discovery is read-only and may wait for an unresponsive tab. It must
  // never occupy the queue used by emergency locks and presentation mutations.
  if (message.kind === "GET_PRESENTATION_TARGETS") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Metin işlemleri yalnızca eklenti menüsünden yapılabilir." };
    return { ok: true, targets: await presentation.targets() };
  }
  if (message.kind === "GET_PRESENTATION_STATUS") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Metin işlemleri yalnızca eklenti menüsünden yapılabilir." };
    return { ok: true, presentation: await presentation.inspectStatus(serializeProtection) };
  }
  if (message.kind === "READ_PRESENTATION_SELECTION") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Metin işlemleri yalnızca eklenti menüsünden yapılabilir." };
    if (!Number.isSafeInteger(message.tabId) || typeof message.documentToken !== "string")
      return { ok: false, error: "Hedef sekme seçin." };
    return { ok: true, selection: await presentation.selection(message.tabId!, message.documentToken),
      documentToken: message.documentToken };
  }

  if (message.kind === "PREVIEW_PRESENTATION" ||
    message.kind === "APPROVE_PRESENTATION" || message.kind === "CLEAR_PRESENTATION") {
    if (!isTrustedExtensionPage(sender)) return { ok: false, error: "Metin işlemleri yalnızca eklenti menüsünden yapılabilir." };
    return serializeProtection(async (): Promise<RuntimeReply> => {
      try {
        switch (message.kind) {
          case "PREVIEW_PRESENTATION": {
            if (!Number.isSafeInteger(message.tabId) || typeof message.documentToken !== "string")
              return { ok: false, error: "Hedef sekme seçin." };
            return { ok: true, presentation: await presentation.preview(message.tabId!, message.documentToken, "text" in message ? message.text : undefined) };
          }
          case "APPROVE_PRESENTATION":
            if (typeof message.previewId !== "string") return { ok: false, error: "Önce metni önizleyin." };
            return { ok: true, ...await presentation.approve(message.previewId) };
          case "CLEAR_PRESENTATION": {
            const result = await presentation.clear();
            return { ok: true, state: await readState(), presentation: await presentation.status(),
              ...(result ? { verification: result.verification } : {}) };
          }
        }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "Metin işlemi tamamlanamadı." };
      }
      return { ok: false, error: "Geçersiz metin işlemi." };
    });
  }
  if (message.kind === "PRESENTATION_DOCUMENT_CLOSED" && trustedWhatsApp(sender) && typeof message.documentToken === "string") {
    await serializeProtection(() => presentation.documentClosed(sender.tab!.id!, message.documentToken!));
    return { ok: true, state: await readState() };
  }

  if (message.kind === "GET_MEET_DIAGNOSTICS" || message.kind === "CLEAR_MEET_DIAGNOSTICS") {
    if (!isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Ölçümler yalnızca eklenti arayüzünden yönetilebilir." };
    }
    if (message.kind === "CLEAR_MEET_DIAGNOSTICS") await clearMeetDiagnostics();
    return { ok: true, diagnostics: await getMeetDiagnostics() };
  }

  if (message.kind === "GET_MEET_INTEGRATION") {
    if (!isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Entegrasyon durumu yalnızca eklenti arayüzünde gösterilir." };
    }

    return { ok: true, meet: await getMeetIntegrationStatus() };
  }

  if (message.kind === "SET_MEET_INTEGRATION" && typeof message.enabled === "boolean") {
    if (!isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Entegrasyonu yalnızca eklenti arayüzü değiştirebilir." };
    }

    return { ok: true, meet: await setMeetIntegrationEnabled(message.enabled) };
  }

  if (message.kind === "SET_MEET_JOIN_LOCK" && typeof message.enabled === "boolean") {
    if (!isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Katılım kilidini yalnızca eklenti arayüzü değiştirebilir." };
    }
    return { ok: true, meet: await setMeetJoinLockEnabled(message.enabled) };
  }

  if (message.kind === "MEET_BRIDGE_READY") {
    if (!isTrustedMeetContentScript(sender) || !(await isMeetIntegrationEnabled())) {
      return { ok: false, error: "Doğrulanmamış Meet köprüsü." };
    }

    await markMeetBridgeReady({ tabId: sender.tab!.id!, documentId: sender.documentId! });
    return { ok: true, bridgeRegistered: true };
  }

  if (message.kind === "MEETING_SIGNAL" && isMeetingSignal(message.signal)) {
    const trusted = message.signal.platform === "meet" ? isTrustedMeetContentScript(sender)
      : message.signal.platform === "zoom" ? isTrustedZoomContentScript(sender, true)
      : isTrustedTeamsContentScript(sender);
    if (!trusted) {
      return { ok: false, error: "Doğrulanmamış toplantı sinyali." };
    }

    const signal = message.signal;
    return serializeProtection(() => handleMeetingSignal(signal, {
      lock: () => transitionTo("locked"), readState,
      beforeSignal: (event, doc) => presentation.onSignal(event, doc),
      deliver: (state) => presentation.deliver(state),
    }, sender.tab?.id !== undefined && sender.documentId
      ? { tabId: sender.tab.id, documentId: sender.documentId, frameId: sender.frameId ?? 0 } : undefined));
  }

  if (
    message.kind === "SET_PROTECTION_MODE" &&
    (message.mode === "locked" || message.mode === "unlocked")
  ) {
    if (message.mode === "unlocked" && !isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Kilidi yalnızca eklenti arayüzü açabilir." };
    }

    if (message.mode === "locked") return serializeProtection(async () => ({ ok: true, ...await presentation.lockEmpty() }));
    const revision = message.expectedRevision ?? (await serializeProtection(readState)).revision;
    return withPin(async (): Promise<RuntimeReply> => {
      try { await authorizePin(message.pin, "unlock"); }
      catch (error) {
        return { ok: false, pinRequired: true, error: error instanceof Error ? error.message : "PIN doğrulanamadı." };
      }
      return serializeProtection(async (): Promise<RuntimeReply> => {
        if ((await readState()).revision !== revision) return { ok: false, error: "Kilit durumu değişti. Tekrar onaylayın." };
        await presentation.clear();
        const state = await transitionTo("unlocked");
        const verification = await broadcastState(state);
        return { ok: true, state, verification, presentation: await presentation.status() };
      });
    });
  }

  return { ok: false, error: "Desteklenmeyen istek." };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  void handleRequest(request, sender)
    .then(sendResponse)
    .catch(() => sendResponse({ ok: false, error: "Koruma durumu guncellenemedi." }));
  return true;
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "lock-presentation") {
    return;
  }

  void serializeProtection(() => presentation.lockEmpty()).catch(() => undefined);
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") void chrome.runtime.openOptionsPage().catch(() => undefined);
  // Initialization/repair and transitions share one queue; no stale read/write.
  void readState().catch(() => undefined);
  void reconcileMeetIntegration().catch(() => undefined);
  void reconcileZoomIntegration().catch(() => undefined);
  void reconcileTeamsIntegration().catch(() => undefined);
});

chrome.runtime.onStartup.addListener(() => {
  void reconcileMeetIntegration().catch(() => undefined);
  void reconcileZoomIntegration().catch(() => undefined);
  void reconcileTeamsIntegration().catch(() => undefined);
});

chrome.permissions.onRemoved.addListener((permissions) => {
  if (permissions.permissions?.includes("idle")) {
    if (idleListenerRegistered) chrome.idle?.onStateChanged.removeListener(onIdleState);
    idleListenerRegistered = false;
    void idleLock.reconcile().catch(() => undefined);
  }
  // Recheck the exact optional grant, including partial/replaced host grants.
  void reconcileZoomIntegration().catch(() => undefined);
  void reconcileTeamsIntegration().catch(() => undefined);
  if (includesMeetOrigin(permissions.origins)) {
    void disableMeetAfterPermissionRemoval().catch(() => undefined);
  }
});

let idleListenerRegistered = false;
function onIdleState(state: `${chrome.idle.IdleState}`): void {
  void idleLock.changed(state).catch(() => undefined);
}
function registerIdleListener(): void {
  if (idleListenerRegistered || !chrome.idle?.onStateChanged) return;
  chrome.idle.onStateChanged.addListener(onIdleState);
  idleListenerRegistered = true;
}
registerIdleListener();
chrome.permissions.onAdded?.addListener((permissions) => {
  if (permissions.permissions?.includes("idle")) {
    registerIdleListener();
    void idleLock.reconcile().catch(() => undefined);
  }
});
void idleLock.reconcile().catch(() => undefined);

chrome.tabs.onRemoved.addListener((tabId) => {
  void serializeProtection(() => presentation.tabChanged(tabId)).catch(() => undefined);
  void forgetZoomBridge(tabId).catch(() => undefined);
  void forgetTeamsBridge(tabId).catch(() => undefined);
  void forgetMeetBridge(tabId).catch(() => undefined);
  void forgetJoinDocument(tabId).catch(() => undefined);
});

void reconcileMeetIntegration().catch(() => undefined);
void reconcileZoomIntegration().catch(() => undefined);
void reconcileTeamsIntegration().catch(() => undefined);

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "loading") void serializeProtection(() => presentation.tabChanged(tabId)).catch(() => undefined);
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === PRESENTATION_ALARM) void serializeProtection(() => presentation.expire()).catch(() => undefined);
});
void serializeProtection(() => presentation.expire()).catch(() => undefined);
