import { shouldLockForMeetingSignal } from "../shared/meeting-signal.js";
import { isMeetIntegrationEnabled, recordMeetEvent } from "./meet-integration.js";
import { deliverProtectionState, type LockDelivery } from "./lock-delivery.js";
import { diagnosticsGeneration, recordMeetTiming } from "./meet-diagnostics.js";
import { lockOnceForJoin, type JoinDocument } from "./meet-join-once.js";
import { isZoomIntegrationEnabled, recordZoomEvent } from "./zoom-integration.js";
import { diagnosticsGeneration as zoomGeneration, recordZoomTiming } from "./zoom-diagnostics.js";
import { isTeamsIntegrationEnabled, recordTeamsEvent } from "./teams-integration.js";
import { diagnosticsGeneration as teamsGeneration, recordTeamsTiming } from "./teams-diagnostics.js";
import { hasTrackedCapture } from "./presentation-capture.js";

const integrations = {
  meet: { enabled: isMeetIntegrationEnabled, generation: diagnosticsGeneration, timing: recordMeetTiming, event: recordMeetEvent },
  zoom: { enabled: isZoomIntegrationEnabled, generation: zoomGeneration, timing: recordZoomTiming, event: recordZoomEvent },
  teams: { enabled: isTeamsIntegrationEnabled, generation: teamsGeneration, timing: recordTeamsTiming, event: recordTeamsEvent },
};

interface StateOperations {
  lock(): Promise<ProtectionState>;
  readState(): Promise<ProtectionState>;
  beforeSignal?(signal: MeetingSignal, document?: JoinDocument): Promise<void>;
  deliver?(state: ProtectionState): Promise<LockDelivery>;
}

// Caller must authenticate sender and validate the signal before entering here.
export async function handleMeetingSignal(
  signal: MeetingSignal, operations: StateOperations, document?: JoinDocument,
): Promise<RuntimeReply> {
  const started = performance.now();
  const receivedAt = Date.now();
  const integration = integrations[signal.platform];
  const generation = integration.generation();
  const isJoin = signal.type === "meeting-joined";
  if (isJoin && !document) return { ok: false, error: "Katılım belgesi doğrulanamadı." };
  const enabled = await integration.enabled(isJoin);
  const finishesTrackedCapture = !enabled && document &&
    (signal.type === "capture-error" || signal.type === "capture-ended") &&
    await hasTrackedCapture(signal, document);
  if (!enabled && !finishesTrackedCapture) {
    return { ok: false, error: "Toplantı entegrasyonu kapalı veya izin kaldırılmış." };
  }

  const timing: MeetTimingRecord = {
    id: crypto.randomUUID(), type: signal.type, receivedAt,
    sourceOccurredAt: signal.occurredAt,
    authorizationMs: performance.now() - started,
    outcome: "observed",
  };
  if (signal.platform !== "meet") timing.sourceFrame = document?.frameId ? "child" : "top";

  try {
    if (!isJoin) await operations.beforeSignal?.(signal, document);
    if (shouldLockForMeetingSignal(signal.type)) {
      const persistenceStart = performance.now();
      // Persist before delivery so new/restored documents also start locked.
      const state = isJoin && document
        ? await lockOnceForJoin(document, signal.attemptId, async () => {
          await operations.beforeSignal?.(signal, document);
          return operations.lock();
        }, signal.platform)
        : await operations.lock();
      if (!state) return { ok: true, state: await operations.readState() };
      timing.persistenceMs = performance.now() - persistenceStart;
      timing.persistedAt = Date.now();
      const delivery = await (operations.deliver ?? deliverProtectionState)(state);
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
      integration.timing(timing, generation),
      integration.event(signal.type, receivedAt),
    ]);
  }
}
