import { MEET_ORIGIN_PATTERN } from "../shared/meeting-signal.js";

const ENABLED_STORAGE_KEY = "perde.integrations.meet.enabled";
const JOIN_LOCK_KEY = "perde.integrations.meet.lockOnJoin";
const DOCUMENTS_KEY = "perde.integrations.meet.documents";
const LAST_EVENT_STORAGE_KEY = "perde.integrations.meet.lastEvent";

const SCRIPT_IDS = ["perde-meet-isolated-v1", "perde-meet-main-v1"] as const;

const SCRIPT_DEFINITIONS: chrome.scripting.RegisteredContentScript[] = [
  {
    id: SCRIPT_IDS[0],
    matches: [MEET_ORIGIN_PATTERN],
    js: ["integrations/meet-isolated.js", "integrations/meet-join.js"],
    runAt: "document_start",
    persistAcrossSessions: true,
    world: "ISOLATED",
  },
  {
    id: SCRIPT_IDS[1],
    matches: [MEET_ORIGIN_PATTERN],
    js: ["integrations/meet-main.js"],
    runAt: "document_start",
    persistAcrossSessions: true,
    world: "MAIN",
  },
];

async function readEnabledSetting(): Promise<boolean> {
  const stored = await chrome.storage.local.get(ENABLED_STORAGE_KEY);
  return stored[ENABLED_STORAGE_KEY] === true;
}

async function writeEnabledSetting(enabled: boolean): Promise<void> {
  await chrome.storage.local.set({ [ENABLED_STORAGE_KEY]: enabled });
}

async function hasMeetPermission(): Promise<boolean> {
  return chrome.permissions.contains({ origins: [MEET_ORIGIN_PATTERN] });
}

// Keep the share-request path independent of UI status and diagnostic storage.
// Do not cache permission grants: an old document may still send after revocation.
export async function isMeetIntegrationEnabled(requireJoinLock = false): Promise<boolean> {
  const [enabled, permitted, joinEnabled] = await Promise.all([
    readEnabledSetting(), hasMeetPermission(),
    requireJoinLock ? readJoinLockSetting() : Promise.resolve(true),
  ]);
  return enabled && permitted && joinEnabled;
}

async function readJoinLockSetting(): Promise<boolean> {
  return (await chrome.storage.local.get(JOIN_LOCK_KEY))[JOIN_LOCK_KEY] === true;
}

export async function setMeetJoinLockEnabled(enabled: boolean): Promise<MeetIntegrationStatus> {
  if (enabled && !(await isMeetIntegrationEnabled())) {
    throw new Error("Önce Google Meet otomatik korumasını açın.");
  }
  await chrome.storage.local.set({ [JOIN_LOCK_KEY]: enabled });
  return getMeetIntegrationStatus();
}

async function getRegisteredScriptIds(): Promise<Set<string>> {
  const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [...SCRIPT_IDS] });
  return new Set(scripts.map((script) => script.id));
}

async function registerMeetScripts(): Promise<void> {
  const registeredIds = await getRegisteredScriptIds();
  const missingScripts = SCRIPT_DEFINITIONS.filter((script) => !registeredIds.has(script.id));

  if (missingScripts.length > 0) {
    await chrome.scripting.registerContentScripts(missingScripts);
  }
  // Existing installations must also receive the additional join observer on reload.
  const existing = SCRIPT_DEFINITIONS.filter((script) => registeredIds.has(script.id));
  if (existing.length) await chrome.scripting.updateContentScripts(existing);
}

async function unregisterMeetScripts(): Promise<void> {
  const registeredIds = await getRegisteredScriptIds();
  const removableIds = SCRIPT_IDS.filter((id) => registeredIds.has(id));

  if (removableIds.length > 0) {
    await chrome.scripting.unregisterContentScripts({ ids: removableIds });
  }
}

async function getOpenMeetTabIds(): Promise<number[]> {
  const tabs = await chrome.tabs.query({ url: MEET_ORIGIN_PATTERN });
  return tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id]));
}

interface MeetDocument { tabId: number; documentId: string }
let documentTail: Promise<void> = Promise.resolve();
async function readDocuments(): Promise<MeetDocument[]> {
  const value: unknown = (await chrome.storage.session.get(DOCUMENTS_KEY))[DOCUMENTS_KEY];
  return Array.isArray(value) ? value.filter((doc): doc is MeetDocument => doc &&
    Number.isSafeInteger(doc.tabId) && doc.tabId >= 0 &&
    typeof doc.documentId === "string" && doc.documentId.length > 0).slice(-256) : [];
}

async function readLastEvent(): Promise<MeetLastEvent | undefined> {
  const stored = await chrome.storage.session.get(LAST_EVENT_STORAGE_KEY);
  const candidate: unknown = stored[LAST_EVENT_STORAGE_KEY];

  if (typeof candidate !== "object" || candidate === null) {
    return undefined;
  }

  const event = candidate as Partial<MeetLastEvent>;
  if (
    (event.type === "meeting-joined" || event.type === "capture-requested" ||
      event.type === "capture-started" ||
      event.type === "capture-error" ||
      event.type === "capture-ended") &&
    typeof event.receivedAt === "number" &&
    Number.isFinite(event.receivedAt)
  ) {
    return { type: event.type, receivedAt: event.receivedAt };
  }

  return undefined;
}

export function markMeetBridgeReady(doc: MeetDocument): Promise<void> {
  const action = documentTail.then(async () => {
    const documents = (await readDocuments()).filter((item) => item.tabId !== doc.tabId);
    documents.push({ tabId: doc.tabId, documentId: doc.documentId });
    await chrome.storage.session.set({ [DOCUMENTS_KEY]: documents.slice(-256) });
  });
  documentTail = action.catch(() => undefined);
  return action;
}

export function forgetMeetBridge(tabId: number): Promise<void> {
  const action = documentTail.then(async () => {
    const documents = await readDocuments();
    await chrome.storage.session.set({ [DOCUMENTS_KEY]: documents.filter((doc) => doc.tabId !== tabId) });
  });
  documentTail = action.catch(() => undefined);
  return action;
}

async function probeBridge(doc: MeetDocument): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const reply: RuntimeReply = await Promise.race([
      chrome.tabs.sendMessage(doc.tabId, { kind: "GET_MEET_BRIDGE_STATUS" } satisfies RuntimeRequest,
        { documentId: doc.documentId }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("No bridge reply")), 3000); }),
    ]);
    return reply?.ok === true && "bridgeStatus" in reply &&
      reply.bridgeStatus.version === 1 && reply.bridgeStatus.ready === true;
  } catch { return false; }
  finally { clearTimeout(timer); }
}

let eventWriteTail: Promise<void> = Promise.resolve();

export function recordMeetEvent(type: MeetingSignalType, receivedAt = Date.now()): Promise<void> {
  const write = eventWriteTail.then(async () => {
    const previous = await readLastEvent();
    // A slow request acknowledgement must not overwrite a later cancel/end event.
    if (!previous || previous.receivedAt <= receivedAt) {
      await chrome.storage.session.set({ [LAST_EVENT_STORAGE_KEY]: { type, receivedAt } });
    }
  });
  eventWriteTail = write.catch(() => undefined);
  return write;
}

export async function getMeetIntegrationStatus(): Promise<MeetIntegrationStatus> {
  const [enabledSetting, permissionGranted, registeredIds, openTabIds, documents, lastEvent, lockOnJoin] =
    await Promise.all([
      readEnabledSetting(),
      hasMeetPermission(),
      getRegisteredScriptIds(),
      getOpenMeetTabIds(),
      readDocuments(),
      readLastEvent(),
      readJoinLockSetting(),
    ]);

  const enabled = enabledSetting && permissionGranted;
  const [bridges, joinDetection] = await Promise.all([
    enabled ? Promise.all(documents.filter((doc) => openTabIds.includes(doc.tabId)).map(async (doc) =>
      ({ tabId: doc.tabId, ready: await probeBridge(doc) }))) : Promise.resolve([]),
    enabled && lockOnJoin ? probeJoinDetection(openTabIds)
      : Promise.resolve({ joinedTabs: 0, outsideTabs: 0, unverifiedTabs: 0,
        unavailableTabs: 0, unknownTabs: 0, pendingTabs: 0, failedTabs: 0 }),
  ]);
  const readyMeetTabs = new Set(bridges.filter((bridge) => bridge.ready).map((bridge) => bridge.tabId)).size;
  const status: MeetIntegrationStatus = {
    enabled,
    lockOnJoin,
    joinDetection,
    permissionGranted,
    scriptsRegistered: SCRIPT_IDS.every((id) => registeredIds.has(id)),
    openMeetTabs: openTabIds.length,
    readyMeetTabs,
    reloadRequired: enabled && readyMeetTabs < openTabIds.length,
  };

  if (lastEvent) {
    status.lastEvent = lastEvent;
  }

  return status;
}

async function probeJoinDetection(tabIds: number[]): Promise<MeetIntegrationStatus["joinDetection"]> {
  const results = await Promise.all(tabIds.map(async (tabId) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const reply: RuntimeReply = await Promise.race([
        chrome.tabs.sendMessage(tabId, { kind: "GET_MEET_JOIN_STATUS" } satisfies RuntimeRequest, { frameId: 0 }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("No observer")), 3000); }),
      ]);
      if (!reply?.ok || !("joinStatus" in reply) || reply.joinStatus.version !== 1) return "unavailable";
      const { presence, lock } = reply.joinStatus;
      if (presence === "outside") return "outside";
      if (presence === "disabled") return "unavailable";
      if (presence !== "joined") return "unknown";
      if (lock === "applied") return "joined";
      return lock === "pending" ? "pending" : "failed";
    } catch { return "unavailable"; }
    finally { clearTimeout(timer); }
  }));
  return {
    joinedTabs: results.filter((result) => result === "joined").length,
    outsideTabs: results.filter((result) => result === "outside").length,
    unverifiedTabs: results.filter((result) => result !== "joined" && result !== "outside").length,
    unavailableTabs: results.filter((result) => result === "unavailable").length,
    unknownTabs: results.filter((result) => result === "unknown").length,
    pendingTabs: results.filter((result) => result === "pending").length,
    failedTabs: results.filter((result) => result === "failed").length,
  };
}

export async function setMeetIntegrationEnabled(enabled: boolean): Promise<MeetIntegrationStatus> {
  if (enabled) {
    if (!(await hasMeetPermission())) {
      throw new Error("Google Meet site izni verilmedi.");
    }

    await registerMeetScripts();
    await writeEnabledSetting(true);
  } else {
    await writeEnabledSetting(false);
    await unregisterMeetScripts();
  }

  return getMeetIntegrationStatus();
}

export async function reconcileMeetIntegration(): Promise<void> {
  const [enabled, permissionGranted] = await Promise.all([
    readEnabledSetting(),
    hasMeetPermission(),
  ]);

  if (enabled && permissionGranted) {
    await registerMeetScripts();
    return;
  }

  if (enabled && !permissionGranted) {
    await writeEnabledSetting(false);
  }

  await unregisterMeetScripts();
}

export async function disableMeetAfterPermissionRemoval(): Promise<void> {
  await writeEnabledSetting(false);
  await unregisterMeetScripts();
}

export function includesMeetOrigin(origins: string[] | undefined): boolean {
  return origins?.includes(MEET_ORIGIN_PATTERN) ?? false;
}
