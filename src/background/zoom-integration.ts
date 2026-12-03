import { ZOOM_ORIGIN_PATTERN, ZOOM_SCRIPT_MATCHES } from "../shared/zoom.js";
import { forgetJoinDocument } from "./meet-join-once.js";

const ENABLED = "perde.integrations.zoom.enabled";
const JOIN = "perde.integrations.zoom.lockOnJoin";
const DOCUMENTS = "perde.integrations.zoom.documents";
const LAST_EVENT = "perde.integrations.zoom.lastEvent";
const IDS = ["perde-zoom-isolated-v1", "perde-zoom-main-v1"];
const SCRIPTS: chrome.scripting.RegisteredContentScript[] = [
  { id: IDS[0]!, matches: ZOOM_SCRIPT_MATCHES, js: ["integrations/zoom-isolated.js", "integrations/zoom-join.js"],
    runAt: "document_start", allFrames: true, persistAcrossSessions: true, world: "ISOLATED" },
  { id: IDS[1]!, matches: ZOOM_SCRIPT_MATCHES, js: ["integrations/zoom-main.js"],
    runAt: "document_start", allFrames: true, persistAcrossSessions: true, world: "MAIN" },
];
interface ZoomDocument { tabId: number; frameId: number; documentId: string }
let documentTail: Promise<void> = Promise.resolve(), registrationTail: Promise<void> = Promise.resolve();
let eventTail: Promise<void> = Promise.resolve();
const flag = async (key: string): Promise<boolean> => (await chrome.storage.local.get(key))[key] === true;
const permission = (): Promise<boolean> => chrome.permissions.contains({ origins: [ZOOM_ORIGIN_PATTERN] });

export async function isZoomIntegrationEnabled(requireJoin = false): Promise<boolean> {
  const flags = await Promise.all([flag(ENABLED), permission(), requireJoin ? flag(JOIN) : Promise.resolve(true)]);
  return flags.every(Boolean);
}

async function documents(): Promise<ZoomDocument[]> {
  const raw: unknown = (await chrome.storage.session.get(DOCUMENTS))[DOCUMENTS];
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is ZoomDocument => item && Number.isSafeInteger(item.tabId) && item.tabId >= 0 &&
    Number.isSafeInteger(item.frameId) && item.frameId >= 0 && typeof item.documentId === "string").slice(-256);
}

export function markZoomBridgeReady(doc: ZoomDocument): Promise<void> {
  const action = documentTail.then(async () => {
    const current = (await documents()).filter((item) => item.tabId !== doc.tabId || item.frameId !== doc.frameId);
    current.push({ tabId: doc.tabId, frameId: doc.frameId, documentId: doc.documentId });
    await chrome.storage.session.set({ [DOCUMENTS]: current.slice(-256) });
  });
  documentTail = action.catch(() => undefined);
  return action;
}

export function forgetZoomBridge(tabId: number): Promise<void> {
  const action = documentTail.then(async () => {
    const current = await documents();
    await Promise.all(current.filter((doc) => doc.tabId === tabId).map((doc) => forgetJoinDocument(tabId, "zoom", doc.frameId)));
    await chrome.storage.session.set({ [DOCUMENTS]: current.filter((doc) => doc.tabId !== tabId) });
  });
  documentTail = action.catch(() => undefined);
  return action;
}

async function register(enabled: boolean): Promise<void> {
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: IDS });
  const ids = new Set(existing.map((script) => script.id));
  if (!enabled) {
    const remove = IDS.filter((id) => ids.has(id));
    if (remove.length) await chrome.scripting.unregisterContentScripts({ ids: remove });
    return;
  }
  const missing = SCRIPTS.filter((script) => !ids.has(script.id));
  if (missing.length) await chrome.scripting.registerContentScripts(missing);
  const updates = SCRIPTS.filter((script) => ids.has(script.id));
  if (updates.length) await chrome.scripting.updateContentScripts(updates);
}

function serializeRegistration(action: () => Promise<void>): Promise<void> {
  const next = registrationTail.then(action);
  registrationTail = next.catch(() => undefined);
  return next;
}

export function reconcileZoomIntegration(): Promise<void> {
  return serializeRegistration(async () => {
    const enabled = await flag(ENABLED), permitted = await permission();
    if (enabled && !permitted) await chrome.storage.local.set({ [ENABLED]: false });
    await register(enabled && permitted);
  });
}

export async function setZoomIntegrationEnabled(enabled: boolean): Promise<ZoomIntegrationStatus> {
  await serializeRegistration(async () => {
    if (enabled && !(await permission())) throw new Error("Zoom site izni verilmedi.");
    if (enabled) await register(true);
    await chrome.storage.local.set({ [ENABLED]: enabled });
    if (!enabled) await register(false);
  });
  return getZoomIntegrationStatus();
}

export async function setZoomJoinLockEnabled(enabled: boolean): Promise<ZoomIntegrationStatus> {
  if (enabled && !(await isZoomIntegrationEnabled())) throw new Error("Önce Zoom otomatik korumasını açın.");
  await chrome.storage.local.set({ [JOIN]: enabled });
  return getZoomIntegrationStatus();
}

export function recordZoomEvent(type: MeetingSignalType, receivedAt = Date.now()): Promise<void> {
  const action = eventTail.then(async () => {
    const previous = (await chrome.storage.session.get(LAST_EVENT))[LAST_EVENT] as MeetLastEvent | undefined;
    if (!previous || previous.receivedAt <= receivedAt) await chrome.storage.session.set({ [LAST_EVENT]: { type, receivedAt } });
  });
  eventTail = action.catch(() => undefined);
  return action;
}

async function queryDocument(doc: ZoomDocument, kind: "GET_ZOOM_BRIDGE_STATUS" | "GET_ZOOM_JOIN_STATUS"): Promise<RuntimeReply> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      chrome.tabs.sendMessage(doc.tabId, { kind } satisfies RuntimeRequest, { documentId: doc.documentId }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("No document response")), 3000); }),
    ]);
  } finally { clearTimeout(timer); }
}

const emptyDetection = (): ZoomIntegrationStatus["joinDetection"] => ({
  joinedTabs: 0, outsideTabs: 0, unverifiedTabs: 0, unavailableTabs: 0, unknownTabs: 0, pendingTabs: 0, failedTabs: 0,
});

export async function getZoomIntegrationStatus(): Promise<ZoomIntegrationStatus> {
  const [enabledFlag, permissionGranted, lockOnJoin, scripts, tabs, docs, last] = await Promise.all([
    flag(ENABLED), permission(), flag(JOIN), chrome.scripting.getRegisteredContentScripts({ ids: IDS }),
    chrome.tabs.query({ url: ZOOM_SCRIPT_MATCHES }), documents(), chrome.storage.session.get(LAST_EVENT),
  ]);
  const enabled = enabledFlag && permissionGranted;
  const tabIds = tabs.flatMap((tab) => tab.id === undefined ? [] : [tab.id]);
  // Address the exact document: a stale frame ID must not verify a newly navigated page.
  const probes = enabled ? await Promise.all(docs.filter((doc) => tabIds.includes(doc.tabId)).map(async (doc) => {
    const [bridge, joined] = await Promise.allSettled([
      queryDocument(doc, "GET_ZOOM_BRIDGE_STATUS"),
      lockOnJoin ? queryDocument(doc, "GET_ZOOM_JOIN_STATUS") : Promise.resolve(null),
    ]);
    const bridgeReply = bridge.status === "fulfilled" ? bridge.value : null;
    const joinReply = joined.status === "fulfilled" ? joined.value : null;
    return { doc, ready: bridgeReply?.ok === true && "bridgeStatus" in bridgeReply &&
      bridgeReply.bridgeStatus.version === 1 && bridgeReply.bridgeStatus.ready,
      join: joinReply?.ok && "joinStatus" in joinReply && joinReply.joinStatus.version === 1 ? joinReply.joinStatus : null };
  })) : [];
  const ready = probes.filter((probe) => probe.ready);
  const readyTabs = new Set(ready.map((probe) => probe.doc.tabId));
  const joinDetection = emptyDetection();
  if (enabled && lockOnJoin) for (const id of tabIds) {
    const statuses = probes.filter((probe) => probe.doc.tabId === id).map((probe) => probe.join);
    const inCall = statuses.filter((status) => status?.presence === "joined");
    if (inCall.length) {
      if (inCall.every((status) => status?.lock === "applied")) joinDetection.joinedTabs++;
      else if (inCall.some((status) => status?.lock === "unverified")) { joinDetection.failedTabs++; joinDetection.unverifiedTabs++; }
      else { joinDetection.pendingTabs++; joinDetection.unverifiedTabs++; }
    } else if (statuses.some((status) => status?.presence === "unknown")) {
      joinDetection.unknownTabs++; joinDetection.unverifiedTabs++;
    } else if (statuses.some((status) => status?.presence === "outside")) joinDetection.outsideTabs++;
    else { joinDetection.unavailableTabs++; joinDetection.unverifiedTabs++; }
  }
  const result: ZoomIntegrationStatus = { enabled, lockOnJoin, joinDetection, permissionGranted,
    scriptsRegistered: IDS.every((id) => scripts.some((script) => script.id === id)),
    openZoomTabs: tabIds.length, readyZoomTabs: readyTabs.size, readyFrames: ready.length,
    childFrames: ready.filter((probe) => probe.doc.frameId > 0).length,
    reloadRequired: enabled && readyTabs.size < tabIds.length };
  const event = last[LAST_EVENT] as MeetLastEvent | undefined;
  if (event && ["meeting-joined", "capture-requested", "capture-started", "capture-error", "capture-ended"].includes(event.type) &&
    typeof event.receivedAt === "number" && Number.isFinite(event.receivedAt)) result.lastEvent = { type: event.type, receivedAt: event.receivedAt };
  return result;
}
