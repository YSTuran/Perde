import test from "node:test";
import assert from "node:assert/strict";
import { diagnosticsGeneration, recordMeetTiming, getMeetDiagnostics, clearMeetDiagnostics } from "../dist/background/meet-diagnostics.js";
import { formatMeetTimingReport } from "../dist/shared/meet-timing-report.js";
import { installChromeMock } from "./helpers/chrome-mock.mjs";

function record(receivedAt) {
  return {
    id: crypto.randomUUID(), type: "capture-requested", receivedAt, sourceOccurredAt: receivedAt - 1,
    authorizationMs: 1, outcome: "verified", totalTabs: 2, verifiedTabs: 2, firstAckMs: 3, lastAckMs: 4, deliveryMs: 5,
  };
}

test("concurrent writes keep the latest 30 ordered records and drop extra fields", async () => {
  const { session, local } = installChromeMock();
  await Promise.all(Array.from({ length: 40 }, (_, index) => recordMeetTiming({
    ...record(1000 + index), meetingUrl: "private-url", message: "private-content", tabId: 42,
  }, diagnosticsGeneration())));
  const records = (await getMeetDiagnostics()).records;
  assert.equal(records.length, 30);
  assert.equal(records[0].receivedAt, 1010);
  assert.equal(records.at(-1).receivedAt, 1039);
  assert.equal(JSON.stringify(session).includes("private"), false);
  assert.equal(JSON.stringify(session).includes("tabId"), false);
  assert.deepEqual(Object.keys(local), ["perde.integrations.meet.enabled"]);
});

test("clear also prevents an earlier in-flight request from repopulating the report", async () => {
  installChromeMock();
  const generation = diagnosticsGeneration();
  await recordMeetTiming(record(1000), generation);
  await clearMeetDiagnostics();
  await recordMeetTiming(record(2000), generation);
  assert.deepEqual((await getMeetDiagnostics()).records, []);
  await recordMeetTiming(record(3000), diagnosticsGeneration());
  assert.equal((await getMeetDiagnostics()).records.length, 1);
});

test("a suspended/restarted worker can read session diagnostics", async () => {
  installChromeMock();
  await recordMeetTiming(record(1000), diagnosticsGeneration());
  const restarted = await import(`../dist/background/meet-diagnostics.js?restart=${Date.now()}`);
  assert.equal((await restarted.getMeetDiagnostics()).records.length, 1);
});

test("timing report labels invalid source clocks and partial/no-tabs outcomes honestly", () => {
  const text = formatMeetTimingReport([{ ...record(1000), sourceOccurredAt: 2000, outcome: "partial" }]);
  assert.match(text, /Sinyal → worker: ölçülemedi/);
  assert.match(text, /Koruma doğrulanamadı/);
  assert.match(text, /yalnızca yanıtlayan sekmeler/);
  assert.match(formatMeetTimingReport([{ ...record(1000), outcome: "no-tabs" }]), /başarı ölçümü yok/);
  assert.match(formatMeetTimingReport([]), /Henüz ölçüm yok/);
});
