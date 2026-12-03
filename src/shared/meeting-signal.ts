export const MEET_ORIGIN = "https://meet.google.com";
export const MEET_ORIGIN_PATTERN = `${MEET_ORIGIN}/*`;

const SIGNAL_TYPES: ReadonlySet<MeetingSignalType> = new Set([
  "meeting-joined",
  "capture-requested",
  "capture-started",
  "capture-error",
  "capture-ended",
]);

export function isMeetingSignal(value: unknown): value is MeetingSignal {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<MeetingSignal>;
  return (
    candidate.version === 1 &&
    (candidate.platform === "meet" || candidate.platform === "zoom" || candidate.platform === "teams") &&
    typeof candidate.type === "string" &&
    SIGNAL_TYPES.has(candidate.type as MeetingSignalType) &&
    typeof candidate.attemptId === "string" &&
    candidate.attemptId.length >= 8 &&
    candidate.attemptId.length <= 64 &&
    /^[a-zA-Z0-9-]+$/.test(candidate.attemptId) &&
    typeof candidate.occurredAt === "number" &&
    Number.isFinite(candidate.occurredAt) &&
    candidate.occurredAt >= 0
  );
}

export function shouldLockForMeetingSignal(type: MeetingSignalType): boolean {
  return type === "meeting-joined" || type === "capture-requested" || type === "capture-started";
}

export function isMeetPageUrl(url: string | undefined): boolean {
  if (!url) {
    return false;
  }

  try {
    return new URL(url).origin === MEET_ORIGIN;
  } catch {
    return false;
  }
}
