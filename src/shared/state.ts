export const DEFAULT_PROTECTION_STATE: ProtectionState = Object.freeze({
  schemaVersion: 1,
  mode: "unlocked",
  revision: 0,
  updatedAt: 0,
});

export function isProtectionState(value: unknown): value is ProtectionState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<ProtectionState>;
  return (
    candidate.schemaVersion === 1 &&
    (candidate.mode === "locked" || candidate.mode === "unlocked") &&
    typeof candidate.revision === "number" &&
    Number.isSafeInteger(candidate.revision) &&
    candidate.revision >= 0 &&
    typeof candidate.updatedAt === "number" &&
    Number.isFinite(candidate.updatedAt) &&
    candidate.updatedAt >= 0
  );
}

export function nextProtectionState(
  current: ProtectionState,
  mode: ProtectionMode,
  now: number = Date.now(),
  force = false,
): ProtectionState {
  if (current.mode === mode && !force) {
    return current;
  }
  if (!Number.isSafeInteger(current.revision + 1)) throw new Error("Koruma revizyonu doğrulanamadı.");

  return {
    schemaVersion: 1,
    mode,
    revision: current.revision + 1,
    updatedAt: now,
  };
}

