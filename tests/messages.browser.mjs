import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const conversation = `<div data-testid="conversation-panel-messages" id="messages">
  <div class="message-in" id="incoming" style="padding:12px;margin:12px;min-height:40px">
    <span id="sender">Sentetik grup üyesi</span><span id="text" class="selectable-text">Sentetik gelen mesaj</span>
    <blockquote id="quote">Sentetik alıntı ve gönderen</blockquote>
    <a id="link" href="#private">Sentetik bağlantı başlığı ve açıklaması</a>
    <img id="emoji" class="emoji" alt="Sentetik emoji" width="16" height="16">
    <button id="reaction">Sentetik tepki</button><time>10:00</time>
  </div>
  <div class="message-out" id="outgoing" style="padding:12px;margin:12px;min-height:40px">
    <span>Sentetik giden mesaj</span><div data-testid="image-thumb">
    <img id="media" alt="Sentetik fotoğraf" width="80" height="50" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='50'%3E%3Crect width='80' height='50' fill='%23cbb279'/%3E%3C/svg%3E"></div>
    <span id="caption">Sentetik fotoğraf açıklaması</span><video id="video" width="80" height="30"></video>
  </div>
</div><footer><div id="composer" contenteditable="true">Sentetik taslak</div></footer>`;
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace(/<div id="baseMessages"[\s\S]*?<\/div>/, conversation);
const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: true, media: false, composer: false, search: false, infoPanels: false };
const b = await browserHarness(fixture, preload);
let passed = 0;
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name);
  console.log("PASS " + name); passed++;
}
const apply = (choices = masks) => b.evaluate("testApp.apply('custom'," + JSON.stringify(choices) + ")");
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1100, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate(`window.q=s=>document.querySelector(s); window.hidden=s=>getComputedStyle(q(s)).visibility==='hidden';
    window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    window.cleanMessages=q('#messages').outerHTML;window.originalText=q('#messages').textContent;`);
  await apply();
  await check("message-only settings verify without list or header masks",
    "doc().messagePhase==='ready' && doc().listPhase==='off' && doc().headerPhase==='off' && !document.body.inert");
  await check("incoming/outgoing text, sender, quote, link, caption, emoji and reactions are hidden",
    "['#incoming','#outgoing','#text','#sender','#quote','#link','#caption','#emoji','#reaction'].every(hidden)");
  await check("text masking leaves recognized media, composer, list and header outside its scope",
    "!hidden('#media') && !hidden('#video') && !hidden('#composer') && !hidden('#headerIdentity') && !hidden('#known')");
  await check("opaque placeholders cover the original bubble layout",
    "getComputedStyle(q('#incoming'),'::after').visibility==='visible' && getComputedStyle(q('#incoming'),'::after').backgroundColor==='rgb(35, 70, 60)'");
  await check("masking preserves original message data and does not export text",
    "q('#messages').textContent===originalText && !JSON.stringify(testApp.requests).includes('Sentetik gelen mesaj')");
  await check("masked links and reactions cannot receive keyboard focus",
    "q('#link').focus();q('#reaction').focus();document.activeElement!==q('#link') && document.activeElement!==q('#reaction')");
  console.log("SCREENSHOT " + await b.screenshot("messages-custom"));
  await b.evaluate("q('#messages').style.cssText='height:160px;overflow:auto'");
  const scrollPoint = await b.evaluate("(()=>{const r=q('#messages').getBoundingClientRect();return {x:r.left+60,y:r.top+60}})()");
  await b.call("Input.dispatchMouseEvent", { type: "mouseWheel", ...scrollPoint, deltaX: 0, deltaY: 130 });
  await settle();
  await check("masked conversation can still scroll to older messages", "q('#messages').scrollTop>0 && hidden('#text')");
  await b.evaluate("q('#messages').removeAttribute('style')");
  await b.evaluate("testApp.apply('shared')");
  await check("shared preset keeps message text visible and saved custom preference intact",
    "doc().messagePhase==='off' && !hidden('#text') && testApp.daily.masks.messageText && hidden('#headerIdentity')");
  await b.evaluate("testApp.apply('custom')");
  await check("returning to custom restores message-only settings", "hidden('#text') && !hidden('#headerIdentity')");
  await check("new unclassified text is hidden synchronously before observers run", `(() => {
    q('#messages').insertAdjacentHTML('beforeend','<div id="unknown">Sentetik yeni yapı</div>');
    return hidden('#unknown');
  })()`);
  await check("unknown branch reports partial without exposing it or blocking the composer",
    "doc().messagePhase==='partial' && doc().phase==='partial' && hidden('#unknown') && !document.body.inert && !hidden('#composer')");
  await b.evaluate("q('#unknown').remove()");
  await check("new incoming messages start hidden before classification", `(() => {
    q('#messages').insertAdjacentHTML('beforeend','<div class="message-in" id="newRow"><span>Sentetik yeni mesaj</span></div>');
    return hidden('#newRow span');
  })()`);
  await settle();
  await check("new message is recognized without requiring a status request", "q('#newRow').dataset.perdeMessage==='row' && hidden('#newRow span')");
  await apply({ ...masks, names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true });
  await b.evaluate(`window.headerScans=0;const original=perdeDailyHeader.evaluate;
    perdeDailyHeader.evaluate=(m)=>{headerScans++;return original(m)};
    window.listChanges=0;new MutationObserver(ms=>listChanges+=ms.length).observe(q('#pane-side'),{attributes:true,subtree:true});
    for(let i=0;i<100;i++)q('#text').textContent='Sentetik güncelleme '+i;`);
  await settle();
  await check("message burst does not rescan the list/header or cause an observation loop",
    "headerScans===0 && listChanges===0 && hidden('#text')");
  await apply();
  await check("recycled row losing every identifying selector instantly revokes media restoration", `(() => {
    q('#outgoing').className='unknown-layout';return hidden('#media') && hidden('#caption');
  })()`);
  await check("recycled unknown row cannot keep a verified message status", "doc().messagePhase==='partial'");
  await b.evaluate("q('#messages').outerHTML=cleanMessages");
  await settle();
  await check("conversation replacement restores only recognized bubbles and keeps text hidden",
    "doc().messagePhase==='ready' && hidden('#text') && !hidden('#media')");
  await b.evaluate("q('#messages').removeAttribute('data-testid');q('#messages').setAttribute('role','application')");
  await check("role application fallback supports the alternative message container", "doc().messagePhase==='ready' && hidden('#quote')");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').insertAdjacentHTML('afterbegin','<div id=\"date\">Sentetik tarih</div>')");
  await check("date/system lines remain hidden and are reported as unclassified", "doc().messagePhase==='partial' && hidden('#date')");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#incoming').title='Sentetik özel açıklama'");
  await check("row tooltips keep the entire row hidden and status partial",
    "doc().messagePhase==='partial' && !q('#incoming').hasAttribute('data-perde-message') && hidden('#text')");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').title='Sentetik kapsayıcı açıklaması'");
  await check("container tooltip blocks restoration without claiming verified messages",
    "doc().messagePhase==='blocked' && doc().phase==='partial' && hidden('#media')");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').innerHTML=''");
  await check("known empty conversation is safe without inventing message data", "doc().messagePhase==='ready' && !document.body.inert");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').append(document.createTextNode('Sentetik doğrudan metin 😀'))");
  await check("unexpected direct text hides the scroll surface instead of exposing a raw string",
    "doc().messagePhase==='blocked' && hidden('#messages') && hidden('#media')");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').removeAttribute('data-testid')");
  await settle();
  await check("lost message container activates the full safety cover", "doc().messagePhase==='pending' && document.body.inert");
  await b.evaluate("q('#messages').outerHTML=cleanMessages;q('#messages').append(q('#composer').cloneNode(true))");
  await check("ambiguous container including an editable composer is rejected", "doc().messagePhase==='pending' && document.body.inert");
  await b.evaluate("q('#messages').outerHTML=cleanMessages");
  await settle();
  await check("recovered layout removes the temporary cover while keeping message masks", "doc().messagePhase==='ready' && !document.body.inert && hidden('#text')");
  await b.evaluate("window.savedMain=q('#main');savedMain.remove();q('main').insertAdjacentHTML('beforeend','<div id=\"welcome\"><svg data-icon=\"intro-md-beta-logo-light\"></svg></div>')");
  await check("welcome screen is absent, not a verified message region", "doc().messagePhase==='absent' && !document.body.inert");
  await b.evaluate("q('#welcome').remove()");
  await settle();
  await check("unknown screen without a conversation remains covered", "doc().messagePhase==='pending' && document.body.inert");
  await b.evaluate("q('main').append(savedMain)");
  await check("late old settings cannot reveal masked messages",
    "testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:{...testApp.daily,profile:'off',revision:0}}).dailyDocument.messagePhase==='ready' && hidden('#text')");
  await b.evaluate(`const metadata=testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument;
    testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2},
    approvedMessage:{id:'message-mask-check',text:'Onaylı sentetik mesaj',targetTabId:1,documentToken:metadata.documentToken,expiresAt:Date.now()+60000}});`);
  await check("full presentation curtain overrides visible media and bubble placeholders",
    "document.body.inert && getComputedStyle(q('#media')).opacity==='0' && getComputedStyle(q('#incoming')).opacity==='0'");
  await b.evaluate("testApp.apply('off');testApp.apply('custom')");
  await check("daily changes preserve the approved message and full lock",
    "document.body.inert && testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument.approvedMessageId==='message-mask-check'");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  await check("explicit unlock resumes the message mask", "hidden('#text') && !document.body.inert");
  await b.evaluate("testApp.apply('off')");
  await check("off restores original content and removes message markers",
    "!document.querySelector('[data-perde-message]') && !hidden('#text') && !hidden('#reaction')");
  await apply();
  await b.evaluate("testApp.changeStorage({...testApp.daily,masks:{...testApp.daily.masks,messageText:undefined}})");
  await check("malformed settings cannot silently disable message masking", "doc().phase==='pending' && document.body.inert");
  await b.evaluate("testApp.apply('off')");
  await b.call("Emulation.setDeviceMetricsOverride", { width: 360, height: 1100, deviceScaleFactor: 1, mobile: false });
  await b.go("/popup/popup.html");
  await b.waitFor("!document.getElementById('dailyMessageText').disabled");
  await b.evaluate("window.originalStatus=testApp.status;testApp.status=()=>({...originalStatus(),messageVerifiedTabs:testApp.daily.masks.messageText?1:0});document.getElementById('dailyMessageText').click()");
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("popup enables only the message mask when clicked from off",
    "testApp.daily.profile==='custom' && testApp.daily.masks.messageText && Object.values(testApp.daily.masks).filter(Boolean).length===1");
  await check("popup shows message verification and media exclusion without horizontal overflow",
    "document.getElementById('dailyStatus').textContent.includes('Mesajlar: 1/1') && document.getElementById('dailyStatus').textContent.includes('Medya maskesi kapalı') && document.documentElement.scrollWidth<=innerWidth");
  console.log("SCREENSHOT " + await b.screenshot("messages-popup"));
  await b.evaluate("testApp.status=()=>({...originalStatus(),verifiedTabs:0,partialTabs:1,messageVerifiedTabs:0,messagePartialTabs:1});document.getElementById('checkDaily').click()");
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("partial message verification produces a warning instead of full success",
    "document.getElementById('dailyStatus').textContent.includes('tanınmayan mesaj öğeleri') && document.getElementById('statusBadge').textContent!=='Günlük gizlilik'");
  assert.deepEqual(b.errors, []);
  console.log("Message browser smoke: " + passed + " checks passed. Artifacts: " + b.output);
} finally { await b.close(); }

const start = fixture.indexOf('<section class="conversation"');
const end = fixture.indexOf("</section>", start) + "</section>".length;
const welcome = fixture.slice(0, start) + '<section><svg data-icon="intro-md-beta-logo-light" width="80" height="80"></svg></section>' + fixture.slice(end);
const saved = preload.replace('profile:"off"', 'profile:"custom"').replace('messageText:false', 'messageText:true');
for (const [name, page, phase] of [["conversation", fixture, "ready"], ["welcome", welcome, "absent"]]) {
  const fresh = await browserHarness(page, saved);
  try {
    for (const reload of [false, true]) {
      if (reload) await fresh.call("Page.reload"); else await fresh.go("/fixture");
      await fresh.waitFor("document.readyState==='complete' && document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
      assert.equal(await fresh.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.messagePhase"), phase);
      if (phase === "ready") assert.equal(await fresh.evaluate("getComputedStyle(document.getElementById('text')).visibility"), "hidden");
    }
    assert.deepEqual(fresh.errors, []); passed++;
    console.log("PASS stored message mask on initial " + name + " and refresh");
  } finally { await fresh.close(); }
}
console.log("Message total: " + passed + " checks passed.");
