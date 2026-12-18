declare var perdeLanguage: { text(source: string): string; onChange(listener: () => void): void } | undefined;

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
  approvedMessageId?: string | null;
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


interface ApprovedMessage {
  id: string;
  text: string;
  targetTabId: number;
  documentToken: string;
  expiresAt: number;
}
interface PresentationStatus {
  phase: "empty" | "preview" | "showing";
  captureBusy: boolean;
  unverified?: boolean;
  expiresAt?: number;
  targetTabId?: number;
  previewId?: string;
}
interface PresentationTarget {
  tabId: number;
  documentToken: string;
  active: boolean;
}
interface PresentationDocument {
  version: 1;
  documentToken: string;
  mode: ProtectionMode | "booting";
  revision: number;
  approvedMessageId: string | null;
}


type DailyProfile = "off" | "shared" | "custom" | "intensive";
interface DailyMasks {
  names: boolean; avatars: boolean; previews: boolean;
  headerNames: boolean; headerAvatars: boolean;
  messageText: boolean; media: boolean; composer: boolean; search: boolean; infoPanels: boolean;
}
interface DailySettings {
  schemaVersion: 7;
  revision: number;
  profile: DailyProfile;
  masks: DailyMasks; // Saved custom choices, including while another profile is active.
}
type HeaderIssue = "root" | "limit" | "tooltip" | "title" | "avatar" | "layout" | "controls";
type DailyEvaluationArea = "list" | "header" | "messages" | "media" | "composer" | "search" | "info" | "coordinator";
type DailyEvaluationError = DailyEvaluationArea | "list-limit";
type DailyDiagnosticCode = DailyEvaluationError | "discarded" | "connection" | "timeout" | "reply" | "version" | "revision" | "status" | "pending";
type DailyStructure = Record<keyof typeof import("../shared/daily-structure.js").STRUCTURE_LABELS, number>;
interface DailyDocumentStatus {
  version: 7;
  revision: number;
  phase: "off" | "ready" | "partial" | "blocked" | "pending";
  rows: number;
  blockedRows: number;
  listPhase: "off" | "covered" | "ready" | "partial" | "blocked" | "pending";
  headerPhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
  headerIssue?: HeaderIssue;
  partialRowsOnly?: true;
  evaluationError?: DailyEvaluationError;
  messagePhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
  mediaPhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
  composerPhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
  searchPhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
  infoPhase: "off" | "ready" | "partial" | "absent" | "blocked" | "pending";
}
interface DailyStatus {
  settings: DailySettings;
  diagnostics?: Array<{ code: DailyDiagnosticCode; tabs: number }>;
  totalTabs: number;
  verifiedTabs: number;
  partialTabs: number;
  blockedTabs: number;
  unavailableTabs: number;
  listVerifiedTabs: number;
  listPartialTabs: number;
  hiddenItemsOnly: boolean;
  headerVerifiedTabs: number;
  headerAbsentTabs: number;
  headerBlockedTabs: number;
  headerPartialTabs: number;
  headerIssues?: Array<{ code: HeaderIssue; tabs: number }>;
  messageVerifiedTabs: number;
  messagePartialTabs: number;
  messageBlockedTabs: number;
  messageAbsentTabs: number;
  mediaVerifiedTabs: number;
  mediaPartialTabs: number;
  mediaBlockedTabs: number;
  mediaAbsentTabs: number;
  composerVerifiedTabs: number;
  composerPartialTabs: number;
  composerBlockedTabs: number;
  composerAbsentTabs: number;
  searchVerifiedTabs: number;
  searchPartialTabs: number;
  searchBlockedTabs: number;
  searchAbsentTabs: number;
  infoVerifiedTabs: number;
  infoPartialTabs: number;
  infoBlockedTabs: number;
  infoAbsentTabs: number;
}

type RuntimeRequest =
  | { kind: "RESET_PREFERENCES" }
  | { kind: "GET_CHAT_AVAILABILITY" }
  | { kind: "OPEN_NUMBER_CHAT"; number: string }
  | { kind: "GET_PIN_STATUS" }
  | { kind: "ENABLE_PIN"; pin: string; recovery: string }
  | { kind: "DISABLE_PIN"; pin: string }
  | { kind: "RECOVER_PIN"; recovery: string }
  | { kind: "GET_DAILY_STRUCTURE" }
  | { kind: "GET_IDLE_SETTINGS" }
  | { kind: "SET_IDLE_SETTINGS"; settings: { enabled: boolean; minutes: 1 | 5 | 15 } }
  | { kind: "GET_STATE" }
  | { kind: "GET_DAILY_SETTINGS" }
  | { kind: "GET_DAILY_STATUS" }
  | { kind: "SET_DAILY_SETTINGS"; profile: DailyProfile; masks?: DailyMasks; expectedRevision?: number }
  | { kind: "APPLY_DAILY_SETTINGS"; settings: DailySettings }
  | { kind: "GET_DAILY_DOCUMENT" }
  | { kind: "SET_PROTECTION_MODE"; mode: ProtectionMode; pin?: string; expectedRevision?: number }
  | { kind: "APPLY_STATE"; state: ProtectionState; approvedMessage?: ApprovedMessage }
  | { kind: "GET_PRESENTATION_STATUS" }
  | { kind: "GET_PRESENTATION_TARGETS" }
  | { kind: "GET_PRESENTATION_DOCUMENT" }
  | { kind: "READ_PRESENTATION_SELECTION"; tabId?: number; documentToken?: string }
  | { kind: "PREVIEW_PRESENTATION"; tabId: number; documentToken: string; text: string }
  | { kind: "APPROVE_PRESENTATION"; previewId: string }
  | { kind: "CLEAR_PRESENTATION" }
  | { kind: "PRESENTATION_DOCUMENT_CLOSED"; documentToken: string }
  | { kind: "PRESENTATION_STATUS_CHANGED"; invalidateDraft?: boolean; changedTabId?: number }
  | { kind: "GET_MEET_INTEGRATION" }
  | { kind: "GET_MEET_DIAGNOSTICS" }
  | { kind: "CLEAR_MEET_DIAGNOSTICS" }
  | { kind: "SET_MEET_INTEGRATION"; enabled: boolean }
  | { kind: "SET_MEET_JOIN_LOCK"; enabled: boolean }
  | { kind: "GET_MEET_JOIN_STATUS" }
  | { kind: "GET_MEET_BRIDGE_STATUS" }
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
  | { ok: true; resetUnverifiedTabs: number }
  | { ok: true; chatAvailable: boolean }
  | { ok: true; chatOpened: true }
  | { ok: true; pinEnabled: boolean }
  | { ok: true; dailyStructure: DailyStructure }
  | { ok: true; dailyStructures: Array<DailyStructure | null> }
  | { ok: true; idle: { enabled: boolean; minutes: 1 | 5 | 15 } }
  | { ok: true; daily: DailyStatus }
  | { ok: true; dailySettings: DailySettings }
  | { ok: true; dailyDocument: DailyDocumentStatus }
  | { ok: true; state: ProtectionState; verification?: VerificationResult; presentation?: PresentationStatus }
  | { ok: true; presentation: PresentationStatus }
  | { ok: true; targets: PresentationTarget[] }
  | { ok: true; presentationDocument: PresentationDocument }
  | { ok: true; selection: string; documentToken: string }
  | { ok: true; acknowledgement: StateAppliedReply }
  | { ok: true; meet: MeetIntegrationStatus }
  | { ok: true; zoom: ZoomIntegrationStatus }
  | { ok: true; teams: TeamsIntegrationStatus }
  | { ok: true; bridgeRegistered: true }
  | { ok: true; bridgeStatus: { version: 1; ready: boolean } }
  | { ok: true; diagnostics: MeetDiagnostics }
  | { ok: true; joinStatus: MeetJoinStatus }
  | { ok: false; error: string; pinRequired?: boolean };

