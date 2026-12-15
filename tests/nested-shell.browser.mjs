import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (.*);$/m)[1]);
const fixture = JSON.parse(source.match(/^const fixture = (.*);$/m)[1])
  .replace('id="known">', 'id="known"><time id="rowTime">12:00</time>')
  .replace('<section class="conversation" id="main">', '<section class="conversation" id="main"><div id="chatShell" hidden>')
  .replace('</section>\n</main>', '<footer><div contenteditable="true">Sentetik taslak</div></footer></div>' +
    '<div id="landing"><div>Windows için WhatsApp’ı indirin</div><button>İndir</button></div></section>\n</main>');
const browser = await browserHarness(fixture, preload);
const settle = () => browser.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
try {
  await browser.go("/fixture");
  await browser.evaluate("testApp.apply('intensive')");
  const status = () => browser.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument");
  let s = await status();
  assert.equal(s.headerPhase, "absent");
  assert.equal(s.composerPhase, "absent");
  assert.equal(s.messagePhase, "absent");
  assert.equal(s.mediaPhase, "absent");
  assert.equal(s.listPhase, "ready");
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('#rowTime')).visibility"), "hidden");
  assert.equal(await browser.evaluate("document.body.inert"), false);
  await browser.evaluate("document.querySelector('#landing').remove(); document.querySelector('#chatShell').hidden=false");
  await settle();
  s = await status();
  assert.equal(s.headerPhase, "ready");
  assert.equal(s.composerPhase, "ready");
  assert.equal(s.messagePhase, "ready");
  assert.equal(s.mediaPhase, "ready");
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('#headerIdentity')).visibility"), "hidden");
  await browser.evaluate("document.querySelector('#chatShell').hidden=true; document.querySelector('#main').insertAdjacentHTML('beforeend','<div id=landing><div>Windows için WhatsApp’ı indirin</div><button>İndir</button></div>')");
  await settle();
  s = await status();
  assert.equal(s.headerPhase, "absent");
  assert.equal(s.composerPhase, "absent");
  assert.equal(await browser.evaluate("document.body.inert"), false);
  assert.deepEqual(browser.errors, []);
  console.log("PASS: nested chat shell, welcome, open chat, return to welcome");
} finally { await browser.close(); }
