export interface JoinDocument { tabId: number; documentId: string; frameId?: number }
function storageKey(tabId: number, platform: MeetingPlatform, frameId = 0): string {
  return platform === "meet" ? `perde.meet.joinOnce.${tabId}` : `perde.${platform}.joinOnce.${tabId}.${frameId}`;
}
let tail: Promise<void> = Promise.resolve();
type JoinRecord = { documentId: string; episodes: string[] };
// Bounded fallback for both read and write failures. Successful reads remain
// authoritative; normal worker suspension still uses persisted session records.
const recent = new Map<string, { record: JoinRecord; unpersisted: boolean }>();

// Session storage survives worker suspension; neither URLs nor meeting codes are stored.
export function lockOnceForJoin(
  document: JoinDocument, episodeId: string, lock: () => Promise<ProtectionState>,
  platform: MeetingPlatform = "meet",
): Promise<ProtectionState | null> {
  const action = tail.then(async () => {
    const key = storageKey(document.tabId, platform, document.frameId);
    let readFailed = false;
    const stored = await chrome.storage.session.get(key).catch(() => { readFailed = true; return {}; });
    const value = (stored as { [key: string]: unknown })[key] as
      { documentId?: unknown; episodes?: unknown } | undefined;
    const persisted = value?.documentId === document.documentId && Array.isArray(value.episodes)
      ? value.episodes.filter((id): id is string => typeof id === "string").slice(-64) : [];
    const cached = recent.get(key);
    const fallback = cached && (readFailed || cached.unpersisted) ? cached.record : undefined;
    const episodes = [...new Set([...persisted,
      ...(fallback?.documentId === document.documentId ? fallback.episodes : [])])].slice(-64);
    if (episodes.includes(episodeId)) return null;
    const state = await lock();
    const record = {
      documentId: document.documentId, episodes: [...episodes, episodeId].slice(-64),
    };
    const entry = { record, unpersisted: true };
    recent.delete(key); recent.set(key, entry);
    if (recent.size > 256) recent.delete(recent.keys().next().value!);
    try {
      await chrome.storage.session.set({ [key]: record });
      entry.unpersisted = false;
    } catch {
      // Deduplication is auxiliary: the caller must still deliver the lock.
    }
    return state;
  });
  tail = action.then(() => undefined, () => undefined);
  return action;
}

export function forgetJoinDocument(tabId: number, platform: MeetingPlatform = "meet", frameId = 0): Promise<void> {
  const clear = tail.then(() => {
    const key = storageKey(tabId, platform, frameId);
    recent.delete(key);
    return chrome.storage.session.remove(key);
  });
  tail = clear.catch(() => undefined);
  return clear;
}
