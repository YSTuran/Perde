type ProtectionMode = "unlocked" | "locked";

interface ProtectionState {
  schemaVersion: 1;
  mode: ProtectionMode;
  revision: number;
  updatedAt: number;
}

interface StateAppliedReply {
  applied: true;
  revision: number;
  mode: ProtectionMode;
  documentToken: string;
  appliedAt: number;
}

interface VerificationResult {
  totalTabs: number;
  verifiedTabs: number;
  failedTabIds: number[];
}

type MeetingSignalType =
  | "meeting-joined"
  | "capture-requested"
  | "capture-started"
  | "capture-error"
  | "capture-ended";

interface MeetingSignal {
  version: 1;
  platform: "meet";
  type: MeetingSignalType;
  attemptId: string;
  occurredAt: number;
}

interface MeetLastEvent {
  type: MeetingSignalType;
  receivedAt: number;
}

interface MeetTimingRecord {
  id: string;
  type: MeetingSignalType;
  receivedAt: number;
  sourceOccurredAt: number;
  authorizationMs: number;
  outcome: "verified" | "partial" | "no-tabs" | "observed" | "failed";
  persistedAt?: number;
  persistenceMs?: number;
  dispatchStartedAt?: number;
  verificationFinishedAt?: number;
  firstDomAppliedAt?: number;
  lastDomAppliedAt?: number;
  firstAckMs?: number;
  lastAckMs?: number;
  deliveryMs?: number;
  totalTabs?: number;
  verifiedTabs?: number;
}

interface MeetDiagnostics {
  records: MeetTimingRecord[];
}

interface MeetIntegrationStatus {
  enabled: boolean;
  lockOnJoin: boolean;
  joinDetection: {
    joinedTabs: number; outsideTabs: number; unverifiedTabs: number;
    unavailableTabs: number; unknownTabs: number; pendingTabs: number; failedTabs: number;
  };
  permissionGranted: boolean;
  scriptsRegistered: boolean;
  openMeetTabs: number;
  readyMeetTabs: number;
  reloadRequired: boolean;
  lastEvent?: MeetLastEvent;
}

interface MeetJoinStatus {
  version: 1;
  presence: "joined" | "outside" | "unknown" | "disabled";
  lock: "idle" | "pending" | "applied" | "unverified";
}

type RuntimeRequest =
  | { kind: "GET_STATE" }
  | { kind: "SET_PROTECTION_MODE"; mode: ProtectionMode }
  | { kind: "APPLY_STATE"; state: ProtectionState }
  | { kind: "GET_MEET_INTEGRATION" }
  | { kind: "GET_MEET_DIAGNOSTICS" }
  | { kind: "CLEAR_MEET_DIAGNOSTICS" }
  | { kind: "SET_MEET_INTEGRATION"; enabled: boolean }
  | { kind: "SET_MEET_JOIN_LOCK"; enabled: boolean }
  | { kind: "GET_MEET_JOIN_STATUS" }
  | { kind: "MEET_BRIDGE_READY" }
  | { kind: "MEETING_SIGNAL"; signal: MeetingSignal };

type RuntimeReply =
  | { ok: true; state: ProtectionState; verification?: VerificationResult }
  | { ok: true; acknowledgement: StateAppliedReply }
  | { ok: true; meet: MeetIntegrationStatus }
  | { ok: true; diagnostics: MeetDiagnostics }
  | { ok: true; joinStatus: MeetJoinStatus }
  | { ok: false; error: string };

