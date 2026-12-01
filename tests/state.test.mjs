import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_PROTECTION_STATE,
  isProtectionState,
  nextProtectionState,
} from "../dist/shared/state.js";

test("default state starts unlocked", () => {
  assert.equal(DEFAULT_PROTECTION_STATE.mode, "unlocked");
  assert.equal(DEFAULT_PROTECTION_STATE.revision, 0);
});

test("a lock transition increments the revision", () => {
  const next = nextProtectionState(DEFAULT_PROTECTION_STATE, "locked", 1_000);

  assert.deepEqual(next, {
    schemaVersion: 1,
    mode: "locked",
    revision: 1,
    updatedAt: 1_000,
  });
});

test("repeated lock commands are idempotent", () => {
  const locked = nextProtectionState(DEFAULT_PROTECTION_STATE, "locked", 1_000);
  const repeated = nextProtectionState(locked, "locked", 2_000);

  assert.strictEqual(repeated, locked);
});

test("state validation rejects malformed persisted values", () => {
  assert.equal(isProtectionState(null), false);
  assert.equal(isProtectionState({ mode: "locked", revision: -1 }), false);
  assert.equal(
    isProtectionState({ schemaVersion: 1, mode: "locked", revision: 3, updatedAt: 100 }),
    true,
  );
});

