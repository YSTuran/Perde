import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1]);
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const b = await browserHarness(fixture, preload);
let passed = 0;
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name);
  console.log("PASS " + name); passed++;
}
const apply = async (headerNames, headerAvatars, list = false) =>
  b.evaluate("testApp.apply('custom'," + JSON.stringify({ names: list, avatars: list, previews: list, headerNames, headerAvatars }) + ")");
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1100, height: 740, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate("window.cleanHeader=document.querySelector('#main > header').outerHTML; window.cleanPane=document.getElementById('pane-side').outerHTML");
  await b.evaluate("testApp.apply('shared')");
  await check("both regions verified; header name, subtitle and photo hidden; controls and messages visible", `(() => {
    const d=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument, css=s=>getComputedStyle(document.querySelector(s));
    return d.version===2 && d.listPhase==='ready' && d.headerPhase==='ready' && d.phase==='ready' &&
      css('#headerIdentity').visibility==='hidden' && css('#headerSubtitle').visibility==='hidden' &&
      css('#headerPhoto img').visibility==='hidden' && css('#headerControls button').visibility==='visible' &&
      css('.bubble').visibility==='visible' && !document.body.inert;
  })()`);
  console.log("SCREENSHOT " + await b.screenshot("header-shared"));
  await apply(true, false);
  await check("name-only mask leaves list and photo visible; hidden identity cannot receive keyboard focus", `(() => {
    const identity=document.getElementById('headerIdentity'); identity.tabIndex=0; identity.focus();
    return document.activeElement!==identity && getComputedStyle(identity).visibility==='hidden' &&
      getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='visible' &&
      document.documentElement.dataset.perdeDailyActive==='false' &&
      getComputedStyle(document.querySelector('#known [data-testid=cell-frame-title]')).color!=='rgba(0, 0, 0, 0)';
  })()`);
  await apply(false, true);
  await check("photo-only mask leaves name and subtitle visible",
    "getComputedStyle(document.querySelector('#headerIdentity')).visibility==='visible' && getComputedStyle(document.querySelector('#headerSubtitle')).visibility==='visible' && getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='hidden'");
  await apply(false, false, true);
  await check("list-only settings never hide the conversation header",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='off' && getComputedStyle(document.querySelector('#headerIdentity')).visibility==='visible'");
  await apply(true, true);
  await b.evaluate("document.getElementById('pane-side').remove()");
  await check("header-only settings do not require a chat list",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='ready' && !document.body.inert");
  await b.evaluate("document.querySelector('main').insertAdjacentHTML('afterbegin',cleanPane)");
  await check("replacement header is hidden synchronously before classification", `(() => {
    document.querySelector('#main > header').outerHTML=cleanHeader;
    return getComputedStyle(document.querySelector('#headerIdentity')).visibility==='hidden' &&
      getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='hidden';
  })()`);
  await b.waitFor("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='ready'");
  await b.evaluate(`document.querySelector('#headerPhoto').innerHTML='<span data-icon="default-group" style="display:block;width:44px;height:44px"><svg width="44" height="44"><circle cx="22" cy="22" r="20"/></svg></span>';
    document.querySelector('#headerIdentity [data-testid]').textContent='Sentetik grup';
    document.getElementById('headerSubtitle').textContent='Sentetik üye A, Sentetik üye B';`);
  await check("group default avatar and member subtitle are masked without extracting their text",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='ready' && getComputedStyle(document.querySelector('#headerPhoto svg')).visibility==='hidden' && getComputedStyle(document.querySelector('#headerSubtitle')).visibility==='hidden'");
  await check("new unclassified header branch stays hidden immediately", `(() => {
    const unknown=document.createElement('div'); unknown.id='unknownHeader';unknown.textContent='New identity layout';
    document.querySelector('#main > header').append(unknown);
    return getComputedStyle(unknown).visibility==='hidden';
  })()`);
  await check("unknown branch hides the whole header and reports partial; list remains usable",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial' && getComputedStyle(document.querySelector('#headerControls')).visibility==='hidden' && !document.body.inert");
  await b.evaluate("document.getElementById('unknownHeader').remove()");
  await b.waitFor("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='ready'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.querySelector('#headerIdentity [data-testid]').removeAttribute('data-testid')");
  await check("lost title selector cannot keep an old successful acknowledgement",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked' && getComputedStyle(document.getElementById('headerIdentity')).visibility==='hidden'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.getElementById('headerPhoto').remove()");
  await check("missing photo blocks header without pretending it was masked",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.querySelector('#headerIdentity').append(document.querySelector('#headerIdentity [data-testid]').cloneNode(true))");
  await check("ambiguous identity is rejected", "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.querySelector('#main > header').title='Header-wide private tooltip'");
  await check("header-wide tooltip keeps all its children hidden",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked' && getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='hidden'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.getElementById('headerPhoto').title='Contact name'");
  await apply(true, false);
  await check("name-only protection refuses a name tooltip on the unmasked photo",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader;document.querySelector('#main > header').append(document.createTextNode('Unclassified direct text'))");
  await check("direct header text is hidden and cannot be acknowledged",
    "getComputedStyle(document.querySelector('#main > header')).visibility==='hidden' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader");
  await apply(true, true);
  await b.evaluate("window.savedMain=document.getElementById('main');savedMain.remove();document.querySelector('main').insertAdjacentHTML('beforeend','<section id=\"welcome\"><svg data-icon=\"intro-md-beta-logo-light\" width=\"80\" height=\"80\"></svg></section>')");
  await check("explicit welcome state is not reported as a verified header",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='absent' && !document.body.inert");
  await b.evaluate("document.getElementById('welcome').remove()");
  await b.waitFor("document.body.inert");
  await check("missing conversation root without welcome proof activates the full safety cover",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='blocked'");
  await b.evaluate("document.querySelector('main').append(savedMain)");
  await b.waitFor("!document.body.inert");
  await check("SPA reappearance restores verified header masks",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='ready' && getComputedStyle(document.querySelector('#headerIdentity')).visibility==='hidden'");
  await b.evaluate("window.headerEvaluations=0;const original=perdeDailyHeader.evaluate;perdeDailyHeader.evaluate=(m)=>{headerEvaluations++;return original(m)}");
  await b.evaluate("for(let i=0;i<100;i++)document.querySelector('.bubble').textContent='Synthetic message '+i");
  await b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await check("message-only mutations do not rescan the header", "headerEvaluations===0");
  await b.evaluate("for(let i=0;i<100;i++)document.querySelector('#headerSubtitle').textContent='Synthetic member '+i");
  await b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await check("header mutation burst is batched once without a self-observation loop", "headerEvaluations===1");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("header placeholders cannot override full presentation curtain",
    "document.body.inert && getComputedStyle(document.getElementById('headerIdentity')).opacity==='0' && getComputedStyle(document.querySelector('#headerControls button')).opacity==='0'");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}});testApp.apply('off')");
  await b.waitFor("!document.body.inert");
  await check("off removes every owned header marker and restores original tooltip and text",
    "!document.querySelector('[data-perde-header-part],[data-perde-header-ready]') && document.getElementById('headerIdentity').title==='Örnek Kişi' && getComputedStyle(document.getElementById('headerIdentity')).visibility==='visible'");
  await b.evaluate("testApp.changeStorage({schemaVersion:2,revision:100,profile:'custom',masks:{names:false,avatars:false,previews:false}})");
  await b.waitFor("document.body.inert");
  await check("a malformed new schema cannot silently disable header protection",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='pending'");
  await b.evaluate("testApp.apply('off')");
  await b.call("Emulation.setDeviceMetricsOverride", { width: 360, height: 1000, deviceScaleFactor: 1, mobile: false });
  await b.go("/popup/popup.html");
  await b.waitFor("!document.getElementById('dailyHeaderNames').disabled");
  await b.evaluate("document.getElementById('dailyHeaderNames').click()");
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("popup header toggle enables custom without activating list or photo masks",
    "testApp.daily.profile==='custom' && testApp.daily.masks.headerNames && !testApp.daily.masks.headerAvatars && !testApp.daily.masks.names && !testApp.daily.masks.avatars && !testApp.daily.masks.previews");
  await check("popup identifies header verification and excluded message content",
    "document.getElementById('dailyStatus').textContent.includes('Başlık: 1/1') && document.getElementById('dailyStatus').textContent.includes('Mesaj içeriği')");
  await b.evaluate("document.getElementById('dailyTitle').scrollIntoView()");
  console.log("SCREENSHOT " + await b.screenshot("header-popup"));
  assert.deepEqual(b.errors, []);
  console.log("Header browser: " + passed + " checks passed. Artifacts: " + b.output);
} finally { await b.close(); }

// Real navigation starts with the production bootstrap curtain already active.
// Test both an open conversation and a known welcome page with stored masks on.
const start = fixture.indexOf('<section class="conversation"');
const end = fixture.indexOf("</section>", start) + "</section>".length;
const welcomeFixture = fixture.slice(0, start) +
  '<section><svg data-icon="intro-md-beta-logo-light" width="80" height="80"></svg></section>' + fixture.slice(end);
for (const [name, page, phase] of [["conversation", fixture, "ready"], ["welcome", welcomeFixture, "absent"]]) {
  const fresh = await browserHarness(page, preload.replace('profile:"off"', 'profile:"shared"'));
  try {
    await fresh.go("/fixture");
    await fresh.waitFor("document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
    assert.equal(await fresh.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase"), phase);
    await fresh.call("Page.reload");
    await fresh.waitFor("document.readyState==='complete' && document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
    assert.equal(await fresh.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase"), phase);
    assert.deepEqual(fresh.errors, []);
    passed++; console.log("PASS initial " + name + " and refresh with saved masks do not deadlock under bootstrap curtain");
  } finally { await fresh.close(); }
}
console.log("Header total: " + passed + " checks passed.");
