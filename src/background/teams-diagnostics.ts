const STORAGE_KEY = "perde.teams.timing.v1";
const LIMIT = 30;
let writeTail: Promise<void> = Promise.resolve();
let generation = 0;

const OPTIONAL_NUMBERS = [
  "persistedAt", "persistenceMs", "dispatchStartedAt", "verificationFinishedAt",
  "firstDomAppliedAt", "lastDomAppliedAt", "firstAckMs", "lastAckMs",
  "deliveryMs", "totalTabs", "verifiedTabs",
] as const;

// Explicit allowlist: never copy page payloads, URLs or tab metadata into diagnostics.
function sanitize(value: unknown): MeetTimingRecord | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Partial<MeetTimingRecord>;
  if (typeof candidate.id !== "string" || !/^[a-f0-9-]{36}$/.test(candidate.id) ||
    !["meeting-joined", "capture-requested", "capture-started", "capture-error", "capture-ended"].includes(candidate.type ?? "") ||
    !["verified", "partial", "no-tabs", "observed", "failed"].includes(candidate.outcome ?? "") ||
    ![candidate.receivedAt, candidate.sourceOccurredAt, candidate.authorizationMs].every(
      (entry) => typeof entry === "number" && Number.isFinite(entry) && entry >= 0,
    )) return null;

  const record: MeetTimingRecord = {
    id: candidate.id, type: candidate.type!, outcome: candidate.outcome!,
    receivedAt: candidate.receivedAt!, sourceOccurredAt: candidate.sourceOccurredAt!,
    authorizationMs: candidate.authorizationMs!,
  };
  for (const key of OPTIONAL_NUMBERS) {
    const entry = candidate[key];
    if (typeof entry === "number" && Number.isFinite(entry) && entry >= 0) record[key] = entry;
  }
  if (candidate.sourceFrame === "top" || candidate.sourceFrame === "child") record.sourceFrame = candidate.sourceFrame;
  return record;
}

async function readRecords(): Promise<MeetTimingRecord[]> {
  const stored = await chrome.storage.session.get(STORAGE_KEY);
  const raw: unknown = stored[STORAGE_KEY];
  return Array.isArray(raw) ? raw.flatMap((value) => {
    const safe = sanitize(value);
    return safe ? [safe] : [];
  }).slice(-LIMIT) : [];
}

export function diagnosticsGeneration(): number { return generation; }

export function recordTeamsTiming(record: MeetTimingRecord, startedInGeneration: number): Promise<void> {
  const safe = sanitize(record);
  if (!safe) return Promise.resolve();
  const write = writeTail.then(async () => {
    if (startedInGeneration !== generation) return;
    const records = await readRecords();
    if (startedInGeneration !== generation) return;
    records.push(safe);
    records.sort((a, b) => a.receivedAt - b.receivedAt);
    await chrome.storage.session.set({ [STORAGE_KEY]: records.slice(-LIMIT) });
  });
  writeTail = write.catch(() => undefined);
  return write;
}

export async function getTeamsDiagnostics(): Promise<MeetDiagnostics> {
  await writeTail;
  return { records: await readRecords() };
}

export function clearTeamsDiagnostics(): Promise<void> {
  generation++;
  const clear = writeTail.then(() => chrome.storage.session.remove(STORAGE_KEY));
  writeTail = clear.catch(() => undefined);
  return clear;
}
