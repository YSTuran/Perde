export interface JoinDocument { tabId: number; documentId: string; frameId?: number }
function storageKey(tabId: number, platform: MeetingPlatform, frameId = 0): string {
  return platform === "meet" ? `perde.meet.joinOnce.${tabId}` : `perde.${platform}.joinOnce.${tabId}.${frameId}`;
}
let tail: Promise<void> = Promise.resolve();

// Session storage survives worker suspension; neither URLs nor meeting codes are stored.
export function lockOnceForJoin(
  document: JoinDocument, episodeId: string, lock: () => Promise<ProtectionState>,
  platform: MeetingPlatform = "meet",
): Promise<ProtectionState | null> {
  const action = tail.then(async () => {
    const key = storageKey(document.tabId, platform, document.frameId);
    const value = (await chrome.storage.session.get(key))[key] as
      { documentId?: unknown; episodes?: unknown } | undefined;
    const episodes = value?.documentId === document.documentId && Array.isArray(value.episodes)
      ? value.episodes.filter((id): id is string => typeof id === "string").slice(-64) : [];
    if (episodes.includes(episodeId)) return null;
    const state = await lock();
    await chrome.storage.session.set({ [key]: {
      documentId: document.documentId, episodes: [...episodes, episodeId].slice(-64),
    } });
    return state;
  });
  tail = action.then(() => undefined, () => undefined);
  return action;
}

export function forgetJoinDocument(tabId: number, platform: MeetingPlatform = "meet", frameId = 0): Promise<void> {
  const clear = tail.then(() => chrome.storage.session.remove(storageKey(tabId, platform, frameId)));
  tail = clear.catch(() => undefined);
  return clear;
}
