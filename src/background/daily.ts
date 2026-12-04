import { DAILY_KEY, DEFAULT_DAILY, nextDaily, validDaily } from "../shared/daily.js";
import { deadline } from "../shared/presentation.js";

let tail: Promise<void> = Promise.resolve();
export async function readDaily(): Promise<DailySettings> {
  const raw: unknown = (await chrome.storage.local.get(DAILY_KEY))[DAILY_KEY];
  if (raw === undefined) return structuredClone(DEFAULT_DAILY);
  if (!validDaily(raw)) throw new Error("Günlük ayarlar okunamadı. Profili yeniden seçin.");
  return { schemaVersion: 1, revision: raw.revision, profile: raw.profile,
    masks: { names: raw.masks.names, avatars: raw.masks.avatars, previews: raw.masks.previews } };
}
async function collect(settings: DailySettings, apply: boolean): Promise<DailyStatus> {
  const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
  const states = await Promise.all(tabs.map(async (tab): Promise<DailyDocumentStatus | null> => {
    try {
      if (tab.id === undefined || tab.discarded) return null;
      const request: RuntimeRequest = apply ? { kind: "APPLY_DAILY_SETTINGS", settings } : { kind: "GET_DAILY_DOCUMENT" };
      const reply: RuntimeReply = await deadline(chrome.tabs.sendMessage(tab.id, request, { frameId: 0 }));
      if (!reply?.ok || !("dailyDocument" in reply)) return null;
      const status = reply.dailyDocument;
      return status.version === 1 && status.revision === settings.revision &&
        ["off", "ready", "partial", "blocked", "pending"].includes(status.phase) &&
        Number.isSafeInteger(status.rows) && status.rows >= 0 &&
        Number.isSafeInteger(status.blockedRows) && status.blockedRows >= 0 && status.blockedRows <= status.rows ? status : null;
    } catch { return null; }
  }));
  return { settings, totalTabs: tabs.length,
    verifiedTabs: states.filter((s) => s?.phase === "ready" || s?.phase === "off").length,
    partialTabs: states.filter((s) => s?.phase === "partial").length,
    blockedTabs: states.filter((s) => s?.phase === "blocked").length,
    unavailableTabs: states.filter((s) => !s || s.phase === "pending").length };
}
export async function getDailyStatus(): Promise<DailyStatus> {
  await tail;
  return collect(await readDaily(), false);
}
export function setDailySettings(profile: unknown, masks?: unknown): Promise<DailyStatus> {
  const action = tail.then(async () => {
    let current: DailySettings;
    try { current = await readDaily(); } catch { current = structuredClone(DEFAULT_DAILY); }
    const settings = nextDaily(current, profile, masks);
    // Store only profile choices, never names, avatar URLs, messages or selectors.
    await chrome.storage.local.set({ [DAILY_KEY]: settings });
    return collect(settings, true);
  });
  tail = action.then(() => undefined, () => undefined);
  return action;
}
