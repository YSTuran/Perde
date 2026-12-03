type ProtectionMode = "unlocked" | "locked";
type MeetingPlatform = "meet" | "zoom" | "teams";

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
  platform: MeetingPlatform;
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
  sourceFrame?: "top" | "child";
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

interface ZoomIntegrationStatus extends Omit<MeetIntegrationStatus, "openMeetTabs" | "readyMeetTabs"> {
  openZoomTabs: number;
  readyZoomTabs: number;
  readyFrames: number;
  childFrames: number;
}

interface TeamsIntegrationStatus extends Omit<ZoomIntegrationStatus, "openZoomTabs" | "readyZoomTabs"> {
  openTeamsTabs: number;
  readyTeamsTabs: number;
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
  | { kind: "GET_ZOOM_INTEGRATION" }
  | { kind: "SET_ZOOM_INTEGRATION"; enabled: boolean }
  | { kind: "SET_ZOOM_JOIN_LOCK"; enabled: boolean }
  | { kind: "GET_ZOOM_JOIN_STATUS" }
  | { kind: "GET_ZOOM_BRIDGE_STATUS" }
  | { kind: "ZOOM_BRIDGE_READY" }
  | { kind: "GET_ZOOM_DIAGNOSTICS" }
  | { kind: "CLEAR_ZOOM_DIAGNOSTICS" }
  | { kind: "GET_TEAMS_INTEGRATION" }
  | { kind: "SET_TEAMS_INTEGRATION"; enabled: boolean }
  | { kind: "SET_TEAMS_JOIN_LOCK"; enabled: boolean }
  | { kind: "GET_TEAMS_JOIN_STATUS" }
  | { kind: "GET_TEAMS_BRIDGE_STATUS" }
  | { kind: "TEAMS_BRIDGE_READY" }
  | { kind: "GET_TEAMS_DIAGNOSTICS" }
  | { kind: "CLEAR_TEAMS_DIAGNOSTICS" }
  | { kind: "MEETING_SIGNAL"; signal: MeetingSignal };

type RuntimeReply =
  | { ok: true; state: ProtectionState; verification?: VerificationResult }
  | { ok: true; acknowledgement: StateAppliedReply }
  | { ok: true; meet: MeetIntegrationStatus }
  | { ok: true; zoom: ZoomIntegrationStatus }
  | { ok: true; teams: TeamsIntegrationStatus }
  | { ok: true; bridgeRegistered: true }
  | { ok: true; bridgeStatus: { version: 1; ready: boolean } }
  | { ok: true; diagnostics: MeetDiagnostics }
  | { ok: true; joinStatus: MeetJoinStatus }
  | { ok: false; error: string };

