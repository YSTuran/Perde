import assert from "node:assert/strict";
import { browserHarness } from "./helpers/browser.mjs";

// A synthetic page exposes its shadow root only to this test harness.
const fixture = `<!doctype html><html data-perde-state="unlocked" data-perde-daily-ready="true"
  data-perde-daily-active="true" data-perde-daily-names="true"><head>
  <link rel="stylesheet" href="/content/daily.css"><link rel="stylesheet" href="/content/reveal.css">
  <style>#pane-side { width: 350px; } [role=row] { padding: 15px; } span { display: inline-block; }</style>
  </head><body><div id="pane-side"><div role="row" data-perde-daily-row="ready">
  <span data-testid="cell-frame-title" data-perde-daily-mask="true">Sentetik kişi</span></div></div>
  <script>
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function(options) {
      const result = attach.call(this, options);
      if (this.id === "perde-reveal-root") window.testShadow = result;
      return result;
    };
    window.chrome.storage = { local: { get: async () => ({}) }, onChanged: { addListener() {} } };
  </script><script src="/content/daily-reveal.js"></script></body></html>`;
const b = await browserHarness(fixture, "");
try {
  await b.go("/fixture");
  const run = expression => b.evaluate(expression);
  assert.equal(await run("!!window.testShadow"), true);
  await run("testShadow.getElementById('launcher').click()");
  assert.equal(await run("testShadow.getElementById('hold').disabled"), false);
  assert.equal(await run("testShadow.getElementById('preview').hidden"), true);
  await run("testShadow.getElementById('hold').dispatchEvent(new KeyboardEvent('keydown', {key:' '}))");
  assert.equal(await run("testShadow.getElementById('preview').textContent"), "Sentetik kişi");
  await run("testShadow.getElementById('hold').dispatchEvent(new KeyboardEvent('keyup', {key:' '}))");
  assert.equal(await run("testShadow.getElementById('preview').textContent"), "");
  await run("testShadow.getElementById('hold').dispatchEvent(new KeyboardEvent('keydown', {key:'Enter'}))");
  await run("document.documentElement.dataset.perdeState = 'locked'");
  assert.equal(await run("getComputedStyle(document.getElementById('perde-reveal-root')).display"), "none");
  await b.waitFor("testShadow.getElementById('preview').textContent === ''");
  await run("document.documentElement.dataset.perdeState = 'unlocked'");
  await b.waitFor("!testShadow.getElementById('launcher').hidden");
  await run("testShadow.getElementById('launcher').click()");
  await run("testShadow.getElementById('hold').dispatchEvent(new KeyboardEvent('keydown', {key:' '}))");
  await run("document.querySelector('[data-perde-daily-mask]').textContent = 'Yeni kişi'");
  await b.waitFor("testShadow.getElementById('preview').textContent === ''");
  assert.deepEqual(b.errors, []);
  console.log("PASS: hold, release, full lock and recycled item");
} finally { await b.close(); }
