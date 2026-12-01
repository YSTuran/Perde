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
}

interface VerificationResult {
  totalTabs: number;
  verifiedTabs: number;
  failedTabIds: number[];
}

type MeetingSignalType =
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

interface MeetIntegrationStatus {
  enabled: boolean;
  permissionGranted: boolean;
  scriptsRegistered: boolean;
  openMeetTabs: number;
  readyMeetTabs: number;
  reloadRequired: boolean;
  lastEvent?: MeetLastEvent;
}

type RuntimeRequest =
  | { kind: "GET_STATE" }
  | { kind: "SET_PROTECTION_MODE"; mode: ProtectionMode }
  | { kind: "APPLY_STATE"; state: ProtectionState }
  | { kind: "GET_MEET_INTEGRATION" }
  | { kind: "SET_MEET_INTEGRATION"; enabled: boolean }
  | { kind: "MEET_BRIDGE_READY" }
  | { kind: "MEETING_SIGNAL"; signal: MeetingSignal };

type RuntimeReply =
  | { ok: true; state: ProtectionState; verification?: VerificationResult }
  | { ok: true; acknowledgement: StateAppliedReply }
  | { ok: true; meet: MeetIntegrationStatus }
  | { ok: false; error: string };

