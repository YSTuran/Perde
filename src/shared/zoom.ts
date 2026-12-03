// Host permission is Zoom-only; injection is narrower than the permission.
export const ZOOM_ORIGIN_PATTERN = "https://*.zoom.us/*";
export const ZOOM_SCRIPT_MATCHES = ["https://app.zoom.us/*", "https://*.zoom.us/wc", "https://*.zoom.us/wc/*"];

export function isZoomPageUrl(value: string | undefined, meetingOnly = false): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    const host = url.hostname === "zoom.us" || url.hostname.endsWith(".zoom.us");
    if (url.protocol !== "https:" || url.port !== "" || !host) return false;
    const meeting = /^\/wc(?:\/|$)/.test(url.pathname);
    return meeting || (!meetingOnly && url.hostname === "app.zoom.us");
  } catch { return false; }
}

export function isTrustedZoomContentScript(sender: chrome.runtime.MessageSender, meetingOnly = false): boolean {
  return sender.id === chrome.runtime.id && sender.tab?.id !== undefined &&
    Number.isSafeInteger(sender.frameId) && sender.frameId! >= 0 &&
    typeof sender.documentId === "string" && sender.documentId.length > 0 &&
    (sender.documentLifecycle === undefined || sender.documentLifecycle === "active") &&
    isZoomPageUrl(sender.tab.url) && isZoomPageUrl(sender.url, meetingOnly);
}
