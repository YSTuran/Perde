import test from "node:test";
import assert from "node:assert/strict";

import {
  isMeetPageUrl,
  isMeetingSignal,
  shouldLockForMeetingSignal,
} from "../dist/shared/meeting-signal.js";

const validSignal = {
  version: 1,
  platform: "meet",
  type: "capture-requested",
  attemptId: "12345678-abcd-4321",
  occurredAt: 1_000,
};

test("accepts a structurally valid Meet signal", () => {
  assert.equal(isMeetingSignal(validSignal), true);
});

test("rejects malformed or foreign meeting signals", () => {
  assert.equal(isMeetingSignal({ ...validSignal, platform: "zoom" }), true);
  assert.equal(isMeetingSignal({ ...validSignal, platform: "teams" }), true);
  assert.equal(isMeetingSignal({ ...validSignal, platform: "other" }), false);
  assert.equal(isMeetingSignal({ ...validSignal, attemptId: "short" }), false);
  assert.equal(isMeetingSignal({ ...validSignal, type: "unlock" }), false);
  assert.equal(isMeetingSignal({ ...validSignal, meetingUrl: "https://meet.google.com/private" }), true);
});

test("join, request and started signals can apply the lock; error/end cannot", () => {
  assert.equal(shouldLockForMeetingSignal("meeting-joined"), true);
  assert.equal(shouldLockForMeetingSignal("capture-requested"), true);
  assert.equal(shouldLockForMeetingSignal("capture-started"), true);
  assert.equal(shouldLockForMeetingSignal("capture-error"), false);
  assert.equal(shouldLockForMeetingSignal("capture-ended"), false);
});

test("accepts only the exact Google Meet origin", () => {
  assert.equal(isMeetPageUrl("https://meet.google.com/abc-defg-hij"), true);
  assert.equal(isMeetPageUrl("https://meet.google.com.evil.example/abc"), false);
  assert.equal(isMeetPageUrl("http://meet.google.com/abc"), false);
  assert.equal(isMeetPageUrl(undefined), false);
});

