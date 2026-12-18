import { DAILY_KEY, DEFAULT_DAILY, InvalidDailySettings, dailyMasks, migrateDaily, nextDaily, validDaily } from "../shared/daily.js";
import { deadline } from "../shared/presentation.js";
import { DAILY_DIAGNOSTICS, isEvaluationError } from "../shared/daily-diagnostics.js";
import { validStructure } from "../shared/daily-structure.js";

export async function getDailyStructures(): Promise<Array<DailyStructure | null>> {
  const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
  return Promise.all(tabs.slice(0, 5).map(async (tab) => {
    if (tab.id === undefined || tab.discarded) return null;
    try {
      const reply: RuntimeReply = await deadline(chrome.tabs.sendMessage(tab.id,
        { kind: "GET_DAILY_STRUCTURE" } satisfies RuntimeRequest, { frameId: 0 }));
      return reply?.ok && "dailyStructure" in reply && validStructure(reply.dailyStructure) ? reply.dailyStructure : null;
    } catch { return null; }
  }));
}

let tail: Promise<void> = Promise.resolve();
function serial<T>(operation: () => Promise<T>): Promise<T> {
  const action = tail.then(operation);
  tail = action.then(() => undefined, () => undefined);
  return action;
}
async function readStored(): Promise<DailySettings> {
  const raw: unknown = (await chrome.storage.local.get(DAILY_KEY))[DAILY_KEY];
  if (raw === undefined) return structuredClone(DEFAULT_DAILY);
  const settings = migrateDaily(raw);
  if (!validDaily(raw)) await chrome.storage.local.set({ [DAILY_KEY]: settings });
  return settings;
}
export function readDaily(): Promise<DailySettings> {
  // Migration and preference writes share one queue; a slow legacy read must
  // never overwrite a newer user choice.
  return serial(readStored);
}
function validStatus(status: DailyDocumentStatus, settings: DailySettings): boolean {
  if (!status || status.version !== 7 || status.revision !== settings.revision ||
    !["off", "covered", "ready", "partial", "blocked", "pending"].includes(status.listPhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.headerPhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.messagePhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.mediaPhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.composerPhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.searchPhase) ||
    !["off", "ready", "partial", "absent", "blocked", "pending"].includes(status.infoPhase) ||
    !Number.isSafeInteger(status.rows) || status.rows < 0 ||
    !Number.isSafeInteger(status.blockedRows) || status.blockedRows < 0 || status.blockedRows > status.rows) return false;
  const masks = dailyMasks(settings);
  const listActive = masks.names || masks.avatars || masks.previews;
  const headerActive = masks.headerNames || masks.headerAvatars;
  if ((status.listPhase === "off") !== !listActive || (status.headerPhase === "off") !== !headerActive) return false;
  if ((status.messagePhase === "off") !== !masks.messageText || (status.mediaPhase === "off") !== !masks.media) return false;
  if ((status.composerPhase === "off") !== !masks.composer) return false;
  if ((status.searchPhase === "off") !== !masks.search) return false;
  if ((status.infoPhase === "off") !== !masks.infoPanels) return false;
  if (status.listPhase === "covered" && (!masks.search || !["ready", "partial", "blocked"].includes(status.searchPhase) || status.rows || status.blockedRows)) return false;
  if (status.listPhase === "ready" && (!status.rows || status.blockedRows)) return false;
  if (status.listPhase === "partial" && !status.blockedRows) return false;
  if (status.headerPhase === "partial" && status.headerIssue !== "controls") return false;
  const expected = status.listPhase === "pending" ? "pending"
    : status.listPhase === "blocked" || status.headerPhase === "pending" || status.messagePhase === "pending" || status.mediaPhase === "pending" || status.composerPhase === "pending" || status.searchPhase === "pending" || status.infoPhase === "pending" ? "blocked"
    : [status.listPhase, status.headerPhase, status.messagePhase, status.mediaPhase, status.composerPhase, status.searchPhase, status.infoPhase].some((p) => p === "partial" || p === "blocked") ? "partial"
    : listActive || headerActive || masks.messageText || masks.media || masks.composer || masks.search || masks.infoPanels ? "ready" : "off";
  return status.phase === expected;
}
// A hidden extra can be informational only when the affected region still works.
function onlyHiddenItems(status: DailyDocumentStatus): boolean {
  if (status.phase !== "partial") return false;
  const regions = [status.headerPhase, status.messagePhase, status.mediaPhase];
  if (regions.includes("blocked") || [status.composerPhase, status.searchPhase, status.infoPhase]
    .some((phase) => phase === "partial" || phase === "blocked")) return false;
  if (status.listPhase === "partial" && status.rows === status.blockedRows) return false;
  return (status.messagePhase !== "partial" && status.mediaPhase !== "partial") || status.partialRowsOnly === true;
}

async function collect(settings: DailySettings, apply: boolean): Promise<DailyStatus> {
  const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
  const failures: DailyDiagnosticCode[] = [];
  const states = await Promise.all(tabs.map(async (tab): Promise<DailyDocumentStatus | null> => {
    const fail = (code: DailyDiagnosticCode): null => { failures.push(code); return null; };
    let connectionFailed = false;
    try {
      if (tab.discarded) return fail("discarded");
      if (tab.id === undefined) return fail("connection");
      const id = tab.id;
      const request: RuntimeRequest = apply ? { kind: "APPLY_DAILY_SETTINGS", settings } : { kind: "GET_DAILY_DOCUMENT" };
      const pending = Promise.resolve().then(() => chrome.tabs.sendMessage(id, request, { frameId: 0 }))
        .catch(() => { connectionFailed = true; throw new Error("Daily connection failed"); });
      const reply: RuntimeReply = await deadline(pending);
      if (!reply || typeof reply !== "object" || !reply.ok || !("dailyDocument" in reply) || !reply.dailyDocument) return fail("reply");
      const status = reply.dailyDocument;
      if (status.version !== 7) return fail("version");
      if (status.revision !== settings.revision) return fail("revision");
      if (isEvaluationError(status.evaluationError)) return fail(status.evaluationError);
      if (status.evaluationError !== undefined || !validStatus(status, settings)) return fail("status");
      if (status.phase === "pending") failures.push("pending");
      return status;
    } catch { return fail(connectionFailed ? "connection" : "timeout"); }
  }));
  const issues: HeaderIssue[] = ["root", "limit", "tooltip", "title", "avatar", "layout", "controls"];
  const partial = states.filter((s): s is DailyDocumentStatus => s?.phase === "partial");
  return { settings, totalTabs: tabs.length,
    hiddenItemsOnly: partial.length > 0 && failures.length === 0 && partial.every(onlyHiddenItems) &&
      states.every((s) => s && (s.phase === "off" || s.phase === "ready" || s.phase === "partial")),
    diagnostics: (Object.keys(DAILY_DIAGNOSTICS) as DailyDiagnosticCode[])
      .map((code) => ({ code, tabs: failures.filter((failure) => failure === code).length }))
      .filter((issue) => issue.tabs > 0),
    verifiedTabs: states.filter((s) => s?.phase === "ready" || s?.phase === "off").length,
    partialTabs: partial.length,
    blockedTabs: states.filter((s) => s?.phase === "blocked").length,
    unavailableTabs: states.filter((s) => !s || s.phase === "pending").length,
    listVerifiedTabs: states.filter((s) => s?.listPhase === "ready" || s?.listPhase === "covered").length,
    listPartialTabs: states.filter((s) => s?.listPhase === "partial").length,
    headerVerifiedTabs: states.filter((s) => s?.headerPhase === "ready").length,
    headerPartialTabs: states.filter((s) => s?.headerPhase === "partial").length,
    headerAbsentTabs: states.filter((s) => s?.headerPhase === "absent").length,
    headerBlockedTabs: states.filter((s) => s?.headerPhase === "blocked" || s?.headerPhase === "pending").length,
    messageVerifiedTabs: states.filter((s) => s?.messagePhase === "ready").length,
    messagePartialTabs: states.filter((s) => s?.messagePhase === "partial").length,
    messageAbsentTabs: states.filter((s) => s?.messagePhase === "absent").length,
    messageBlockedTabs: states.filter((s) => s?.messagePhase === "blocked" || s?.messagePhase === "pending").length,
    mediaVerifiedTabs: states.filter((s) => s?.mediaPhase === "ready").length,
    mediaPartialTabs: states.filter((s) => s?.mediaPhase === "partial").length,
    mediaAbsentTabs: states.filter((s) => s?.mediaPhase === "absent").length,
    mediaBlockedTabs: states.filter((s) => s?.mediaPhase === "blocked" || s?.mediaPhase === "pending").length,
    composerVerifiedTabs: states.filter((s) => s?.composerPhase === "ready").length,
    composerPartialTabs: states.filter((s) => s?.composerPhase === "partial").length,
    composerAbsentTabs: states.filter((s) => s?.composerPhase === "absent").length,
    composerBlockedTabs: states.filter((s) => s?.composerPhase === "blocked" || s?.composerPhase === "pending").length,
    searchVerifiedTabs: states.filter((s) => s?.searchPhase === "ready").length,
    searchPartialTabs: states.filter((s) => s?.searchPhase === "partial").length,
    searchAbsentTabs: states.filter((s) => s?.searchPhase === "absent").length,
    searchBlockedTabs: states.filter((s) => s?.searchPhase === "blocked" || s?.searchPhase === "pending").length,
    infoVerifiedTabs: states.filter((s) => s?.infoPhase === "ready").length,
    infoPartialTabs: states.filter((s) => s?.infoPhase === "partial").length,
    infoAbsentTabs: states.filter((s) => s?.infoPhase === "absent").length,
    infoBlockedTabs: states.filter((s) => s?.infoPhase === "blocked" || s?.infoPhase === "pending").length,
    // Only predefined reason codes cross into the popup, never DOM strings.
    headerIssues: issues.map((code) => ({ code, tabs: states.filter((s) =>
      (s?.headerPhase === "blocked" || s?.headerPhase === "pending" || s?.headerPhase === "partial") && s.headerIssue === code).length }))
      .filter((issue) => issue.tabs > 0) };
}
export async function getDailyStatus(): Promise<DailyStatus> {
  return collect(await readDaily(), false);
}
export function setDailySettings(profile: unknown, masks?: unknown, expectedRevision?: number): Promise<DailyStatus> {
  return serial(async () => {
    let current: DailySettings;
    try { current = await readStored(); } catch (error) {
      if (!(error instanceof InvalidDailySettings)) throw error;
      current = structuredClone(DEFAULT_DAILY);
    }
    if (expectedRevision !== undefined && current.revision !== expectedRevision) throw new Error("Profil seçimi güncel değil.");
    const settings = nextDaily(current, profile, masks);
    // Store only profile choices, never names, avatar URLs, messages or selectors.
    await chrome.storage.local.set({ [DAILY_KEY]: settings });
    return collect(settings, true);
  });
}
