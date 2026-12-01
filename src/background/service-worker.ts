import {
  DEFAULT_PROTECTION_STATE,
  isProtectionState,
  nextProtectionState,
} from "../shared/state.js";
import {
  isMeetPageUrl,
  isMeetingSignal,
  shouldLockForMeetingSignal,
} from "../shared/meeting-signal.js";
import {
  disableMeetAfterPermissionRemoval,
  forgetMeetBridge,
  getMeetIntegrationStatus,
  includesMeetOrigin,
  markMeetBridgeReady,
  reconcileMeetIntegration,
  recordMeetEvent,
  setMeetIntegrationEnabled,
} from "./meet-integration.js";

const STORAGE_KEY = "perde.protectionState";
const WHATSAPP_URL_PATTERN = "https://web.whatsapp.com/*";

let transitionTail: Promise<void> = Promise.resolve();

async function readState(): Promise<ProtectionState> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const candidate: unknown = stored[STORAGE_KEY];
  return isProtectionState(candidate) ? candidate : DEFAULT_PROTECTION_STATE;
}

async function persistState(state: ProtectionState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

function transitionTo(mode: ProtectionMode): Promise<ProtectionState> {
  const transition = transitionTail.then(async () => {
    const current = await readState();
    const next = nextProtectionState(current, mode);

    if (next !== current) {
      await persistState(next);
    }

    return next;
  });

  transitionTail = transition.then(
    () => undefined,
    () => undefined,
  );

  return transition;
}

function isStateAppliedReply(value: unknown, revision: number): value is StateAppliedReply {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<StateAppliedReply>;
  return candidate.applied === true && candidate.revision === revision;
}

async function broadcastState(state: ProtectionState): Promise<VerificationResult> {
  const tabs = await chrome.tabs.query({ url: WHATSAPP_URL_PATTERN });

  const results = await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined) {
        return { tabId: -1, verified: false };
      }

      try {
        const reply: unknown = await chrome.tabs.sendMessage(tab.id, {
          kind: "APPLY_STATE",
          state,
        } satisfies RuntimeRequest);

        return {
          tabId: tab.id,
          verified: isStateAppliedReply(reply, state.revision),
        };
      } catch {
        return { tabId: tab.id, verified: false };
      }
    }),
  );

  return {
    totalTabs: tabs.length,
    verifiedTabs: results.filter((result) => result.verified).length,
    failedTabIds: results
      .filter((result) => !result.verified && result.tabId >= 0)
      .map((result) => result.tabId),
  };
}

function isTrustedExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    sender.tab === undefined &&
    typeof sender.url === "string" &&
    sender.url.startsWith(chrome.runtime.getURL(""))
  );
}

function isTrustedMeetContentScript(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id &&
    sender.tab?.id !== undefined &&
    isMeetPageUrl(sender.url)
  );
}

async function handleRequest(
  request: unknown,
  sender: chrome.runtime.MessageSender,
): Promise<RuntimeReply> {
  if (typeof request !== "object" || request === null || !("kind" in request)) {
    return { ok: false, error: "Gecersiz istek." };
  }

  const message = request as Partial<RuntimeRequest>;

  if (message.kind === "GET_STATE") {
    return { ok: true, state: await readState() };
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

  if (message.kind === "MEET_BRIDGE_READY") {
    if (!isTrustedMeetContentScript(sender) || sender.tab?.id === undefined) {
      return { ok: false, error: "Doğrulanmamış Meet köprüsü." };
    }

    await markMeetBridgeReady(sender.tab.id);
    return { ok: true, meet: await getMeetIntegrationStatus() };
  }

  if (message.kind === "MEETING_SIGNAL" && isMeetingSignal(message.signal)) {
    if (!isTrustedMeetContentScript(sender)) {
      return { ok: false, error: "Doğrulanmamış toplantı sinyali." };
    }

    const meetStatus = await getMeetIntegrationStatus();
    if (!meetStatus.enabled) {
      return { ok: false, error: "Google Meet entegrasyonu kapalı." };
    }

    await recordMeetEvent(message.signal.type);

    if (shouldLockForMeetingSignal(message.signal.type)) {
      const state = await transitionTo("locked");
      const verification = await broadcastState(state);
      return { ok: true, state, verification };
    }

    return { ok: true, state: await readState() };
  }

  if (
    message.kind === "SET_PROTECTION_MODE" &&
    (message.mode === "locked" || message.mode === "unlocked")
  ) {
    if (message.mode === "unlocked" && !isTrustedExtensionPage(sender)) {
      return { ok: false, error: "Kilidi yalnızca eklenti arayüzü açabilir." };
    }

    const state = await transitionTo(message.mode);
    const verification = await broadcastState(state);
    return { ok: true, state, verification };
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

  void transitionTo("locked").then(broadcastState).catch(() => undefined);
});

chrome.runtime.onInstalled.addListener(() => {
  void readState().then(persistState).catch(() => undefined);
  void reconcileMeetIntegration().catch(() => undefined);
});

chrome.runtime.onStartup.addListener(() => {
  void reconcileMeetIntegration().catch(() => undefined);
});

chrome.permissions.onRemoved.addListener((permissions) => {
  if (includesMeetOrigin(permissions.origins)) {
    void disableMeetAfterPermissionRemoval().catch(() => undefined);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void forgetMeetBridge(tabId).catch(() => undefined);
});

void reconcileMeetIntegration().catch(() => undefined);

