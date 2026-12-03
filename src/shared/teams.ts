// Exact hosts only: never request all Microsoft, Live or Cloud domains.
export const TEAMS_ORIGIN_PATTERNS = [
  "https://teams.microsoft.com/*",
  "https://teams.live.com/*",
  "https://teams.cloud.microsoft/*",
];
const ORIGINS = new Set(TEAMS_ORIGIN_PATTERNS.map((pattern) => pattern.slice(0, -2)));

export function isTeamsPageUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return ORIGINS.has(url.origin) && url.username === "" && url.password === "";
  } catch { return false; }
}

export function isTrustedTeamsContentScript(sender: chrome.runtime.MessageSender): boolean {
  return sender.id === chrome.runtime.id && sender.tab?.id !== undefined &&
    Number.isSafeInteger(sender.frameId) && sender.frameId! >= 0 &&
    typeof sender.documentId === "string" && sender.documentId.length > 0 &&
    (sender.documentLifecycle === undefined || sender.documentLifecycle === "active") &&
    isTeamsPageUrl(sender.tab.url) && isTeamsPageUrl(sender.url);
}
