import test from "node:test";
import assert from "node:assert/strict";
import { DAILY_KEY, DEFAULT_DAILY, nextDaily } from "../dist/shared/daily.js";
import { getDailyStatus } from "../dist/background/daily.js";

const settings = nextDaily(DEFAULT_DAILY, "intensive");
const status = { version: 7, revision: settings.revision, phase: "ready", listPhase: "ready", rows: 1, blockedRows: 0,
  headerPhase: "ready", messagePhase: "ready", mediaPhase: "ready", composerPhase: "ready", searchPhase: "ready", infoPhase: "absent" };
function harness(respond, tabs) {
  let writes = 0;
  globalThis.chrome = { storage: { local: {
    async get() { return { [DAILY_KEY]: settings }; }, async set() { writes++; },
  } }, tabs: { async query() { return tabs; }, sendMessage: respond } };
  return () => writes;
}
const tabs = (count) => Array.from({ length: count }, (_, id) => ({ id }));

test("diagnostics separate connection, timeout, discarded and malformed responses without exposing errors", async () => {
  const writes = harness((id) => {
    if (id === 1) throw new Error("PRIVATE synchronous failure");
    if (id === 2) return Promise.reject(new Error("PRIVATE URL and stack"));
    if (id === 3) return new Promise(() => {});
    return Promise.resolve(id === 4 ? true : { ok: true });
  }, [{ id: 0, discarded: true }, ...tabs(5).slice(1), { id: 5 }]);
  const result = await getDailyStatus();
  assert.deepEqual(result.diagnostics, [
    { code: "discarded", tabs: 1 }, { code: "connection", tabs: 2 },
    { code: "timeout", tabs: 1 }, { code: "reply", tabs: 2 },
  ]);
  assert.equal(result.unavailableTabs, 6);
  assert.equal(result.verifiedTabs, 0);
  assert.equal(JSON.stringify(result).includes("PRIVATE"), false);
  assert.equal(writes(), 0);
});

test("version, revision and inconsistent states remain distinct from missing transport", async () => {
  const responses = [{ ...status, version: 6 }, { ...status, revision: settings.revision - 1 },
    { ...status, composerPhase: "off" }, { ...status, phase: "pending", listPhase: "pending", rows: 0 }, status];
  harness(async (id) => ({ ok: true, dailyDocument: responses[id] }), tabs(responses.length));
  const result = await getDailyStatus();
  assert.deepEqual(result.diagnostics, [
    { code: "version", tabs: 1 }, { code: "revision", tabs: 1 },
    { code: "status", tabs: 1 }, { code: "pending", tabs: 1 },
  ]);
  assert.equal(result.verifiedTabs, 1);
  assert.equal(result.unavailableTabs, 4);
});

test("only whitelisted evaluation codes are reported and none can claim protection", async () => {
  const codes = ["list", "list-limit", "media", "coordinator", "PRIVATE", { text: "PRIVATE" }];
  harness(async (id) => ({ ok: true, dailyDocument: { ...status, evaluationError: codes[id], stack: "PRIVATE" } }), tabs(codes.length));
  const result = await getDailyStatus();
  assert.deepEqual(result.diagnostics, [
    { code: "status", tabs: 2 }, { code: "list", tabs: 1 }, { code: "list-limit", tabs: 1 },
    { code: "media", tabs: 1 }, { code: "coordinator", tabs: 1 },
  ]);
  assert.equal(result.verifiedTabs, 0);
  assert.equal(result.unavailableTabs, codes.length);
  assert.equal(JSON.stringify(result).includes("PRIVATE"), false);
});

test("a recovered response clears previous diagnostics and old errors cannot override current revisions", async () => {
  let answer = { ...status, evaluationError: "media", revision: settings.revision - 1 };
  harness(async () => ({ ok: true, dailyDocument: answer }), tabs(1));
  assert.deepEqual((await getDailyStatus()).diagnostics, [{ code: "revision", tabs: 1 }]);
  answer = status;
  const recovered = await getDailyStatus();
  assert.deepEqual(recovered.diagnostics, []);
  assert.equal(recovered.verifiedTabs, 1);
});
