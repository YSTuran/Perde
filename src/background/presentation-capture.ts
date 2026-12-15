import type { JoinDocument } from "./meet-join-once.js";

const KEY = "perde.presentation.captures.v1";
interface Capture { key: string; tabId: number; phase: "pending" | "active" }
export function captureKey(signal: MeetingSignal, doc?: JoinDocument): string {
  return JSON.stringify([signal.platform, doc?.tabId, doc?.documentId, doc?.frameId ?? 0, signal.attemptId]);
}
export async function captures(): Promise<Capture[]> {
  const value: unknown = (await chrome.storage.session.get(KEY))[KEY];
  return Array.isArray(value) ? value.filter((v): v is Capture => v && typeof v.key === "string" &&
    Number.isSafeInteger(v.tabId) && (v.phase === "pending" || v.phase === "active")).slice(0, 128) : [];
}
export async function hasTrackedCapture(signal: MeetingSignal, doc?: JoinDocument): Promise<boolean> {
  if (!doc || (signal.type !== "capture-error" && signal.type !== "capture-ended")) return false;
  const key = captureKey(signal, doc);
  return (await captures()).some((capture) => capture.key === key && capture.tabId === doc.tabId);
}
export async function trackCapture(signal: MeetingSignal, doc?: JoinDocument): Promise<void> {
  if (signal.type === "meeting-joined" || !doc) return;
  const key = captureKey(signal, doc), current = await captures();
  const next = current.filter((item) => item.key !== key);
  if (signal.type === "capture-requested" || signal.type === "capture-started") {
    if (next.length >= 128) throw new Error("Too many capture attempts");
    next.push({ key, tabId: doc.tabId, phase: signal.type === "capture-started" ? "active" : "pending" });
  }
  await chrome.storage.session.set({ [KEY]: next });
}
export async function forgetCaptures(tabId: number): Promise<boolean> {
  const current = await captures(), next = current.filter((item) => item.tabId !== tabId);
  if (next.length === current.length) return false;
  await chrome.storage.session.set({ [KEY]: next });
  return true;
}
