import { shouldLockForMeetingSignal } from "../shared/meeting-signal.js";
import { isMeetIntegrationEnabled, recordMeetEvent } from "./meet-integration.js";
import { deliverProtectionState } from "./lock-delivery.js";
import { diagnosticsGeneration, recordMeetTiming } from "./meet-diagnostics.js";

interface StateOperations {
  lock(): Promise<ProtectionState>;
  readState(): Promise<ProtectionState>;
}

// Caller must authenticate sender and validate the signal before entering here.
export async function handleMeetingSignal(signal: MeetingSignal, operations: StateOperations): Promise<RuntimeReply> {
  const started = performance.now();
  const receivedAt = Date.now();
  const generation = diagnosticsGeneration();
  if (!(await isMeetIntegrationEnabled())) {
    return { ok: false, error: "Google Meet entegrasyonu kapalı veya izin kaldırılmış." };
  }

  const timing: MeetTimingRecord = {
    id: crypto.randomUUID(), type: signal.type, receivedAt,
    sourceOccurredAt: signal.occurredAt,
    authorizationMs: performance.now() - started,
    outcome: "observed",
  };

  try {
    if (shouldLockForMeetingSignal(signal.type)) {
      const persistenceStart = performance.now();
      // Persist before delivery so new/restored documents also start locked.
      const state = await operations.lock();
      timing.persistenceMs = performance.now() - persistenceStart;
      timing.persistedAt = Date.now();
      const delivery = await deliverProtectionState(state);
      Object.assign(timing, delivery.timing);
      timing.totalTabs = delivery.verification.totalTabs;
      timing.verifiedTabs = delivery.verification.verifiedTabs;
      timing.outcome = timing.totalTabs === 0 ? "no-tabs"
        : timing.totalTabs === timing.verifiedTabs ? "verified" : "partial";
      return { ok: true, state, verification: delivery.verification };
    }
    // Error/end events never alter the protection state.
    return { ok: true, state: await operations.readState() };
  } catch {
    timing.outcome = "failed";
    return { ok: false, error: "Kilit doğrulanamadı. Paylaşmadan önce manuel kilidi kontrol edin." };
  } finally {
    // These writes run only AFTER lock delivery. Diagnostic failures cannot stop a lock.
    await Promise.allSettled([
      recordMeetTiming(timing, generation),
      recordMeetEvent(signal.type, receivedAt),
    ]);
  }
}
