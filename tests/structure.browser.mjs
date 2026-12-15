import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (.*);$/m)[1]);
const fixture = JSON.parse(source.match(/^const fixture = (.*);$/m)[1])
  .replaceAll('role="row"', 'data-testid="cell-frame-container"')
  .replaceAll('role="listitem"', '')
  .replace('<div data-testid="cell-frame-title" title="Örnek Kişi"><span>Örnek Kişi</span></div>',
    '<span title="Örnek Kişi">Örnek Kişi</span>')
  .replace('<div data-testid="cell-frame-title">Örnek Grup</div>', '<span title="Örnek Grup">Örnek Grup</span>')
  .replace('data-testid="conversation-info-header-chat-title"', 'data-testid="chat-title"');
const browser = await browserHarness(fixture, preload);
try {
  await browser.go("/fixture");
  await browser.evaluate("testApp.apply('shared')");
  const status = await browser.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument");
  assert.equal(status.listPhase, "ready");
  assert.equal(status.headerPhase, "ready");
  const report = await browser.evaluate("testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure");
  assert.equal(report.cellRows, 2);
  assert.equal(report.alternateTitle, 1);
  assert.equal(report.headerTitle, 0);
  assert.ok(Object.values(report).every(value => Number.isInteger(value) && value >= 0 && value <= 99));
  assert.ok(!JSON.stringify(report).includes("Örnek"));
  assert.deepEqual(browser.errors, []);
  console.log("PASS: alternate chat structure and count-only report");
} finally { await browser.close(); }
