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
  b.evaluate("testApp.apply('custom'," + JSON.stringify({ names: list, avatars: list, previews: list, headerNames, headerAvatars, messageText: false, media: false, composer: false, search: false, infoPanels: false }) + ")");
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1100, height: 740, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate("window.cleanHeader=document.querySelector('#main > header').outerHTML; window.cleanPane=document.getElementById('pane-side').outerHTML");
  await b.evaluate(`document.getElementById('headerControls').insertAdjacentHTML('beforeend',
    '<span id="extraText">Synthetic helper label</span><button id="extraButton">Extra action</button><span><img id="extraImage" width="12" height="12" alt="Synthetic extra"></span>');`);
  for (const [name, photo] of [[true, true], [true, false], [false, true]]) {
    await apply(name, photo);
    await check("unrecognized auxiliary controls do not discard masks " + name + "/" + photo, `(() => {
      const d=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument, css=s=>getComputedStyle(document.querySelector(s));
      return d.headerPhase==='partial' && d.phase==='partial' && d.headerIssue==='controls' &&
        (css('#headerIdentity').visibility==='hidden')===${name} &&
        (css('#headerPhoto img').visibility==='hidden')===${photo} &&
        css('#headerControls button').visibility==='visible' && css('#extraText').visibility==='hidden' &&
        css('#extraButton').visibility==='hidden' && css('#extraImage').visibility==='hidden' && !document.body.inert;
    })()`);
  }
  await check("verified toolbar button remains a real hit target despite unknown siblings", `(() => {
    const button=document.querySelector('#headerControls button'), r=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  })()`);
  await check("hidden unknown button cannot receive keyboard focus", `(() => {
    const button=document.getElementById('extraButton');button.focus();return document.activeElement!==button;
  })()`);
  console.log("SCREENSHOT " + await b.screenshot("header-partial"));
  await b.evaluate("testApp.apply('off')");
  await check("disabling masks restores extra items and removes their owned blocked markers",
    "!document.querySelector('[data-perde-header-part]') && getComputedStyle(document.getElementById('extraButton')).visibility==='visible'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader");
  await b.evaluate(`document.querySelector('#headerIdentity span').removeAttribute('data-testid');
    document.querySelector('#headerIdentity span').setAttribute('title','Sentetik kişi');
    document.querySelector('#headerIdentity span').setAttribute('dir','auto');`);
  for (const [name, photo] of [[true, true], [true, false], [false, true]]) {
    await apply(name, photo);
    await check("title fallback independently honors masks " + name + "/" + photo, `(() => {
      const d=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
      return d.headerPhase==='ready' && !d.headerIssue &&
        (getComputedStyle(document.getElementById('headerIdentity')).visibility==='hidden')===${name} &&
        (getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='hidden')===${photo} &&
        getComputedStyle(document.querySelector('#headerControls button')).visibility==='visible';
    })()`);
  }
  await b.evaluate(`document.querySelector('#main > header').outerHTML=cleanHeader;
    const header=document.querySelector('#main > header'), wrap=document.createElement('div');
    wrap.id='sharedWrapper';wrap.style.cssText='display:flex;align-items:center;gap:12px';
    header.prepend(wrap);wrap.append(document.getElementById('headerPhoto'),document.getElementById('headerIdentity'));
    header.append(document.createElement('div'));`);
  for (const [name, photo] of [[true, true], [true, false], [false, true]]) {
    await apply(name, photo);
    await check("nested neutral wrapper independently honors masks " + name + "/" + photo, `(() => {
      const d=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
      return d.headerPhase==='ready' &&
        (getComputedStyle(document.getElementById('headerIdentity')).visibility==='hidden')===${name} &&
        (getComputedStyle(document.querySelector('#headerPhoto img')).visibility==='hidden')===${photo} &&
        getComputedStyle(document.querySelector('#headerControls button')).visibility==='visible';
    })()`);
  }
  await check("unknown content added inside a neutral wrapper stays hidden immediately", `(() => {
    const node=document.createElement('div');node.id='nestedUnknown';node.textContent='Synthetic unknown field';
    document.getElementById('sharedWrapper').append(node);
    return getComputedStyle(node).visibility==='hidden';
  })()`);
  await check("unknown nested content reports a whitelisted reason and never a successful header",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='partial' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerIssue==='controls' && getComputedStyle(document.getElementById('nestedUnknown')).visibility==='hidden'");
  await b.evaluate(`document.querySelector('#main > header').outerHTML=cleanHeader;
    const button=document.createElement('button'), identity=document.getElementById('headerIdentity');
    while(identity.firstChild)button.append(identity.firstChild);identity.append(button);`);
  await apply(true, true);
  await check("native contact-info button wrapping the title remains masked; toolbar still visible",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='ready' && getComputedStyle(document.querySelector('#headerIdentity button')).visibility==='hidden' && getComputedStyle(document.querySelector('#headerControls button')).visibility==='visible'");
  await b.evaluate(`document.querySelector('#main > header').outerHTML=cleanHeader;
    const title=document.querySelector('#headerIdentity span');title.removeAttribute('data-testid');title.title='Synthetic A';
    const other=title.cloneNode(true);other.title='Synthetic B';document.getElementById('headerIdentity').append(other);`);
  await check("ambiguous fallback candidates stay blocked with a title reason",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='blocked' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerIssue==='title'");
  await b.evaluate("document.querySelector('#main > header').outerHTML=cleanHeader");
  await b.evaluate("testApp.apply('shared')");
  await check("both regions verified; header name, subtitle and photo hidden; controls and messages visible", `(() => {
    const d=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument, css=s=>getComputedStyle(document.querySelector(s));
    return d.version===7 && d.listPhase==='ready' && d.headerPhase==='ready' && d.phase==='ready' &&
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
  await check("unknown branch stays hidden while verified controls and masks keep working",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial' && getComputedStyle(document.querySelector('#unknownHeader')).visibility==='hidden' && getComputedStyle(document.querySelector('#headerControls button')).visibility==='visible' && getComputedStyle(document.querySelector('#headerIdentity')).visibility==='hidden' && !document.body.inert");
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
  await check("direct header text is hidden and the result remains partial",
    "getComputedStyle(document.querySelector('#main > header')).visibility==='hidden' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.headerPhase==='partial'");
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
    "document.getElementById('dailyStatus').textContent.includes('Başlık: 1/1') && document.getElementById('dailyStatus').textContent.includes('Mesaj metni maskesi kapalı')");
  await b.evaluate(`window.healthyDailyStatus=testApp.status;testApp.status=()=>({...healthyDailyStatus(),
    verifiedTabs:0,partialTabs:1,headerVerifiedTabs:0,headerPartialTabs:1,headerBlockedTabs:0,
    headerIssues:[{code:'controls',tabs:1}]});document.getElementById('checkDaily').click();`);
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("popup reports applied masks and hidden extras without claiming full verification",
    "document.getElementById('dailyStatus').textContent.includes('1/1 sekmede seçili maskeler uygulandı') && document.getElementById('dailyStatus').textContent.includes('başlık kısmen doğrulandı') && !document.getElementById('dailyStatus').textContent.includes('başlık tanınamadı') && document.getElementById('statusBadge').textContent==='Günlük koruma kısmi'");
  await b.evaluate("document.getElementById('dailyTitle').scrollIntoView()");
  console.log("SCREENSHOT " + await b.screenshot("header-partial-popup"));
  await b.evaluate("testApp.status=healthyDailyStatus");
  await b.evaluate(`const originalStatus=testApp.status;testApp.status=()=>({...originalStatus(),
    verifiedTabs:0,partialTabs:1,headerVerifiedTabs:0,headerBlockedTabs:1,
    headerIssues:[{code:'title',tabs:1}]});document.getElementById('checkDaily').click();`);
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("popup explains the missing area once instead of duplicating a generic partial warning",
    "document.getElementById('dailyStatus').textContent.includes('İsim alanı tek olarak belirlenemedi') && !document.getElementById('dailyStatus').textContent.includes('koruma kısmen')");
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
