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

type RuntimeRequest =
  | { kind: "GET_STATE" }
  | { kind: "SET_PROTECTION_MODE"; mode: ProtectionMode }
  | { kind: "APPLY_STATE"; state: ProtectionState };

type RuntimeReply =
  | { ok: true; state: ProtectionState; verification?: VerificationResult }
  | { ok: true; acknowledgement: StateAppliedReply }
  | { ok: false; error: string };

