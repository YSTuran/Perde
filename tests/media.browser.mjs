import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='50'%3E%3Crect width='80' height='50' fill='%23cbb279'/%3E%3C/svg%3E";
const conversation = `<div id="messages" data-testid="conversation-panel-messages" style="height:300px;overflow:auto">
  <div class="message-in" id="plain"><span class="selectable-text">Sentetik normal metin</span><img class="emoji" alt="😀"></div>
  <div class="message-out" id="photo"><div data-testid="image-thumb"><img src="${picture}" width="80" height="50"></div><span class="selectable-text" id="caption">Sentetik fotoğraf açıklaması</span></div>
  <div class="message-in" id="video"><div data-testid="video-thumb"><video width="80" height="30" controls></video></div><span>Sentetik video</span></div>
  <div class="message-out" id="sticker"><div data-testid="sticker-container"><img src="${picture}" width="50" height="30"></div></div>
  <div class="message-in" id="file"><span data-icon="document-pdf"></span><a download="sentetik.pdf" href="${picture}"><span class="selectable-text">Sentetik belge.pdf</span></a></div>
  <div class="message-in" id="audio"><audio controls></audio><span>Sentetik ses kaydı</span></div>
  <div class="message-out" id="gif"><span data-icon="gif"></span><video width="80" height="30"></video></div>
  <div class="message-in" id="background"><div style="width:80px;height:30px;background-image:url(&quot;${picture}&quot;)"></div><span>Sentetik arka plan</span></div>
  <div class="message-out" id="canvas"><canvas width="80" height="30"></canvas></div>
  <div class="message-in" id="quoted"><span class="selectable-text">Sentetik alıntı</span><blockquote><img src="${picture}" width="50" height="30"></blockquote></div>
</div><footer><div contenteditable="true" id="composer">Sentetik taslak</div></footer>`;
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace(/<div id="baseMessages"[\s\S]*?<\/div>/, conversation)
  .replace("</style>", "#messages>.message-in,#messages>.message-out{padding:12px;margin:10px;min-height:40px}</style>");
const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: true, composer: false, search: false, infoPanels: false };
const b = await browserHarness(fixture, preload);
let passed = 0;
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name);
  console.log("PASS " + name); passed++;
}
const apply = (choices = masks) => b.evaluate("testApp.apply('custom'," + JSON.stringify(choices) + ")");
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate(`window.q=s=>document.querySelector(s);window.hidden=s=>getComputedStyle(q(s)).visibility==='hidden';
    window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    window.clean=q('#messages').outerHTML;window.original=q('#messages').textContent;
    window.viewer=()=>{const v=document.createElement('div');v.id='viewer';v.dataset.testid='media-modal';v.setAttribute('role','dialog');
      v.style.cssText='position:fixed;inset:20%;padding:20px;background:white;z-index:100';
      v.innerHTML='<button id="close" title="Kapat"><span data-icon="x-viewer">Kapat</span></button><p id="viewerName">Sentetik isim ve dosya adı</p><img id="viewerImage" width="100" height="80"><button id="download">İndir</button>';
      v.querySelector('#close').onclick=()=>v.remove();document.body.append(v);return v;};`);
  await apply();
  await check("media-only protection independently verifies the conversation",
    "doc().mediaPhase==='ready' && doc().messagePhase==='off' && doc().headerPhase==='off' && !document.body.inert");
  await check("photo, video, sticker, file, audio, GIF, canvas, background and quoted media are hidden",
    "['#photo img','#caption','#video video','#sticker img','#file a','#audio audio','#gif video','#background div','#canvas canvas','#quoted'].every(hidden)");
  await check("plain messages, emoji, list, header and composer remain usable",
    "!hidden('#plain .selectable-text') && !hidden('#plain img') && !hidden('#headerIdentity') && !hidden('#known') && !hidden('#composer')");
  await check("media captions cannot leak through native tooltips or focusable download links",
    "q('#file a').focus(); document.activeElement!==q('#file a') && getComputedStyle(q('#photo'),'::after').visibility==='visible'");
  await check("original content is unchanged and no filename or URL is exported",
    "q('#messages').textContent===original && !JSON.stringify(testApp.requests).includes('Sentetik belge') && !JSON.stringify(testApp.requests).includes('data:image')");
  console.log("SCREENSHOT " + await b.screenshot("media-only"));
  const wheel = await b.evaluate("(()=>{const r=q('#messages').getBoundingClientRect();return {x:r.left+50,y:r.top+150}})()");
  await b.call("Input.dispatchMouseEvent", { type: "mouseWheel", ...wheel, deltaX: 0, deltaY: 160 });
  await settle();
  await check("wheel scrolling works over masked media", "q('#messages').scrollTop>0 && hidden('#photo img')");
  await b.evaluate("q('#messages').scrollTop=0");
  await settle();
  await b.evaluate(`q('#plain').addEventListener('pointerenter', () => {
    q('#plain').insertAdjacentHTML('beforeend','<button><img id="hoverImage"></button>');
  }, {once:true})`);
  const plainPoint = await b.evaluate("(()=>{const r=q('#plain .selectable-text').getBoundingClientRect();return {x:r.left+2,y:r.top+2}})()");
  await b.call("Input.dispatchMouseEvent", {type:"mouseMoved", x:5, y:5});
  await b.call("Input.dispatchMouseEvent", {type:"mouseMoved", ...plainPoint});
  await b.waitFor("!!q('#hoverImage')");
  await settle();
  await check("hover diagnostic captures only bounded structural counts",
    `(() => {const r=testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure;
      return r.hoverSamples>0 && r.hoverImages===1 && r.hoverImagesInButtons===1 &&
        r.hoverRowsMarkedMedia===1 && !JSON.stringify(r).includes('Sentetik')})()`);
  await b.evaluate("q('#messages').outerHTML=clean");
  await apply({ ...masks, messageText: true });
  await check("combined text/media masks cannot restore each other's protected content", "hidden('#plain .selectable-text') && hidden('#photo img') && doc().mediaPhase==='ready'");
  await apply({ ...masks, messageText: true, media: false, composer: false, search: false, infoPanels: false });
  await check("turning only media off preserves the text mask and restores recognized images", "hidden('#plain .selectable-text') && !hidden('#photo img')");
  await apply();
  await check("media inserted into a previously verified text row is hidden synchronously", `(() => {
    q('#plain').insertAdjacentHTML('beforeend','<img id="lateMedia" width="30" height="20">');return hidden('#lateMedia') && hidden('#plain .selectable-text');
  })()`);
  await settle();
  await check("recycled text-to-media row is reclassified without a status request", "q('#plain').dataset.perdeMedia==='masked' && hidden('#lateMedia')");
  await b.evaluate("q('#messages').outerHTML=clean");
  await check("new unknown branch starts hidden", `(()=>{q('#messages').insertAdjacentHTML('beforeend','<div id="unknown"><img>Unknown card</div>');return hidden('#unknown')})()`);
  await check("unknown media layout is partial, not full verification", "doc().mediaPhase==='partial' && !document.body.inert");
  await b.evaluate("q('#messages').outerHTML=clean;q('#photo').className='new-layout'");
  await check("lost row selector cannot expose old media or claim verification", "hidden('#photo img') && doc().mediaPhase==='partial'");
  await b.evaluate("q('#messages').outerHTML=clean");
  await check("replaced conversation restores independent masks", "doc().mediaPhase==='ready' && !hidden('#plain .selectable-text') && hidden('#photo img')");
  await b.evaluate(`const style=document.createElement('style');
    style.textContent='.synthetic-background{background-image:linear-gradient(red,blue),radial-gradient(white,black)}' +
      '.synthetic-media{background-image:linear-gradient(red,blue),url(data:image/png;base64,AA==)}' +
      '.synthetic-hover:hover {background-image:linear-gradient(red,blue)}';
    document.head.append(style);q('#plain').classList.add('synthetic-background');`);
  await settle();
  await check("decorative gradients preserve plain text", "q('#plain').dataset.perdeMedia==='text' && !hidden('#plain .selectable-text')");
  await b.evaluate("q('#plain').classList.replace('synthetic-background','synthetic-media')");
  await settle();
  await check("a gradient combined with a class-based image is still masked", "q('#plain').dataset.perdeMedia==='masked' && hidden('#plain .selectable-text')");
  await b.evaluate("q('#plain').classList.replace('synthetic-media','synthetic-hover'); q('#messages').scrollTop=0");
  await settle();
  const hoverPoint = await b.evaluate("(()=>{const r=q('#plain .selectable-text').getBoundingClientRect();return {x:r.left+2,y:r.top+2}})()");
  await b.call("Input.dispatchMouseEvent", {type:"mouseMoved", x:5, y:5});
  await b.call("Input.dispatchMouseEvent", {type:"mouseMoved", ...hoverPoint});
  await b.evaluate("q('#plain').setAttribute('data-testid','msg-container')");
  await settle();
  await check("hover gradient and DOM updates keep plain text visible",
    "q('#plain').dataset.perdeMedia==='text' && !hidden('#plain .selectable-text') && getComputedStyle(q('#plain')).backgroundImage.includes('gradient')");
  await b.evaluate("q('#messages').outerHTML=clean;window.headerScans=0;const original=perdeDailyHeader.evaluate;perdeDailyHeader.evaluate=(m)=>{headerScans++;return original(m)}");
  await b.evaluate("for(let i=0;i<100;i++)q('#caption').textContent='Sentetik açıklama '+i");
  await settle();
  await check("media mutation bursts do not rescan the header", "headerScans===0 && hidden('#caption')");
  await check("new viewer is hidden before observer classification", "viewer(); hidden('#viewerImage') && hidden('#viewerName')");
  await check("known viewer keeps only its close control usable", "doc().mediaPhase==='ready' && !hidden('#close') && hidden('#download') && hidden('#viewerName')");
  await check("hidden viewer actions cannot receive keyboard focus", "q('#download').focus();document.activeElement!==q('#download')");
  console.log("SCREENSHOT " + await b.screenshot("media-viewer"));
  const closePoint = await b.evaluate("(()=>{const r=q('#close').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
  await b.call("Input.dispatchMouseEvent", { type: "mousePressed", ...closePoint, button: "left", clickCount: 1 });
  await b.call("Input.dispatchMouseEvent", { type: "mouseReleased", ...closePoint, button: "left", clickCount: 1 });
  await check("native viewer close works without disabling the media mask", "!q('#viewer') && testApp.daily.masks.media && hidden('#photo img')");
  await b.evaluate("viewer();doc()");
  await check("viewer losing all native selectors stays hidden synchronously", "q('#viewer').removeAttribute('role');q('#viewer').removeAttribute('data-testid');hidden('#viewerImage')");
  await settle();
  await check("unrecognized recycled viewer remains hidden and reports partial", "doc().mediaPhase==='partial' && hidden('#viewerImage')");
  await b.evaluate("for(let i=0;i<21;i++){const v=document.createElement('div');v.className='excessViewer';v.setAttribute('role','dialog');v.textContent='Sentetik';document.body.append(v)}");
  await check("viewer limit preserves covers on a previously recognized viewer that lost its selectors",
    "doc().mediaPhase==='partial' && hidden('#viewerImage') && q('#viewer').dataset.perdeMedia==='viewer'");
  await b.evaluate("document.querySelectorAll('.excessViewer').forEach(v=>v.remove())");
  await b.evaluate("q('#viewer').remove();viewer();q('#close').remove()");
  await check("unknown dismissal layout stays opaque and reports partial", "doc().mediaPhase==='partial' && hidden('#viewerImage') && hidden('#viewerName')");
  await b.evaluate("q('#viewer').remove();viewer();q('#close').title='Sentetik özel dosya adı'");
  await check("private native tooltip cannot be restored with the close control", "doc().mediaPhase==='partial' && hidden('#close')");
  await b.evaluate(`q('#viewer').remove();const d=document.createElement('dialog');d.id='native';d.innerHTML='<button aria-label="Kapat" id="nativeClose">Kapat</button><img id="nativeImage" width="100" height="80"><p>Sentetik özel medya</p>';
    d.querySelector('button').onclick=()=>d.close();document.body.append(d);d.showModal();`);
  await check("native top-layer media dialog stays masked with a usable close", "doc().mediaPhase==='ready' && hidden('#nativeImage') && !hidden('#nativeClose')");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("full presentation lock overrides media close controls and placeholders",
    "document.body.inert && getComputedStyle(q('#nativeClose')).opacity==='0' && getComputedStyle(q('#photo')).opacity==='0'");
  await b.evaluate("q('#native').close();q('#native').remove();testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  await check("unlock resumes the media mask", "doc().mediaPhase==='ready' && hidden('#photo img') && !document.body.inert");
  await b.evaluate("const v=viewer();q('#messages').append(v);v.insertAdjacentHTML('beforeend','<div class=\"message-in\"><span class=\"selectable-text\" id=\"nestedText\">Sentetik medya adı</span></div>')");
  await check("conversation restoration cannot reveal a nested viewer's text", "doc().mediaPhase==='ready' && getComputedStyle(q('#nestedText')).opacity==='0'");
  await b.call("Page.bringToFront");
  const fullscreen = await b.call("Runtime.evaluate", { expression: "q('#viewer').remove();viewer();q('#viewer').requestFullscreen()", userGesture: true, awaitPromise: true });
  assert.ok(!fullscreen.exceptionDetails, JSON.stringify(fullscreen.exceptionDetails));
  await settle();
  await check("media stays opaque in fullscreen with a usable dismissal control",
    "!!document.fullscreenElement && doc().mediaPhase==='ready' && getComputedStyle(q('#viewerImage')).opacity==='0' && !hidden('#close')");
  await b.evaluate("document.exitFullscreen()");
  await b.evaluate("q('#viewer').remove();const p=viewer();p.removeAttribute('role');p.removeAttribute('data-testid');p.setAttribute('popover','manual');p.showPopover()");
  await settle();
  await check("native top-layer popover stays covered by media protection", "doc().mediaPhase==='ready' && getComputedStyle(q('#viewerImage')).opacity==='0' && !hidden('#close')");
  await b.evaluate("q('#viewer').hidePopover();q('#viewer').remove()");
  await b.evaluate("q('#messages').removeAttribute('data-testid')");
  await settle();
  await check("missing conversation boundary applies full safety cover", "doc().mediaPhase==='pending' && document.body.inert");
  await b.evaluate("q('#messages').outerHTML=clean");
  await check("recognized layout recovers without exposing media", "doc().mediaPhase==='ready' && !document.body.inert && hidden('#photo img')");
  await b.evaluate("q('#messages').innerHTML='<div class=\"message-in\"><span class=\"selectable-text\">Sentetik</span></div>'.repeat(501)");
  await check("structure limit cannot leave already classified rows visible", "doc().mediaPhase==='blocked' && hidden('#messages')");
  await b.evaluate("q('#messages').outerHTML=clean;viewer();testApp.apply('off')");
  await check("off restores original media/viewer and removes all owned media markers",
    "!hidden('#photo img') && !hidden('#viewerImage') && !document.querySelector('[data-perde-media],[data-perde-media-close]')");
  await b.evaluate("q('#viewer').remove();testApp.apply('shared')");
  await check("shared preset includes media while normal message text stays visible",
    "doc().mediaPhase==='ready' && doc().messagePhase==='off' && hidden('#photo img') && !hidden('#plain .selectable-text')");
  await check("old settings cannot silently reveal media",
    "testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:{...testApp.daily,profile:'off',revision:0}}).dailyDocument.mediaPhase==='ready' && hidden('#photo img')");
  await b.evaluate("testApp.changeStorage({...testApp.daily,masks:{...testApp.daily.masks,media:undefined}})");
  await check("corrupt new settings stay covered", "doc().phase==='pending' && document.body.inert");
  await b.call("Emulation.setDeviceMetricsOverride", { width: 520, height: 600, deviceScaleFactor: 1, mobile: false });
  await b.go("/popup/popup.html");
  await b.waitFor("!document.getElementById('dailyMedia').disabled");
  await b.evaluate("document.getElementById('dailyMedia').click()");
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("popup enables media independently and reports its own verification",
    "testApp.daily.profile==='custom' && testApp.daily.masks.media && Object.values(testApp.daily.masks).filter(Boolean).length===1 && document.getElementById('dailyStatus').textContent.includes('Medya: 1/1')");
  await check("popup offers intensive and fits its viewport", "!document.querySelector('option[value=intensive]').disabled && document.documentElement.scrollWidth<=innerWidth");
  console.log("SCREENSHOT " + await b.screenshot("media-popup"));
  await b.evaluate("window.healthy=testApp.status;testApp.status=()=>({...healthy(),verifiedTabs:0,partialTabs:1,mediaVerifiedTabs:0,mediaPartialTabs:1});document.getElementById('checkDaily').click()");
  await b.waitFor("!document.getElementById('checkDaily').disabled");
  await check("partial media status is visibly distinct from verified protection",
    "document.getElementById('statusBadge').textContent==='Günlük koruma kısmi' && document.getElementById('dailyStatus').textContent.includes('görüntüleyici')");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
const saved = preload.replace('profile:"off"', 'profile:"custom"').replace('media:false', 'media:true');
for (const [name, page] of [["conversation", fixture], ["viewer", fixture.replace("</body>", '<div role="dialog"><button aria-label="Kapat">Kapat</button><img id="startupViewer" width="80" height="50"></div></body>')]]) {
  const fresh = await browserHarness(page, saved);
  try {
    for (const reload of [false, true]) {
      if (reload) await fresh.call("Page.reload"); else await fresh.go("/fixture");
      await fresh.waitFor("document.readyState==='complete' && document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
      assert.equal(await fresh.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.mediaPhase"), "ready");
      assert.equal(await fresh.evaluate("getComputedStyle(document.querySelector('#photo img')).visibility"), "hidden");
      if (name === "viewer") assert.equal(await fresh.evaluate("getComputedStyle(document.getElementById('startupViewer')).visibility"), "hidden");
    }
    assert.deepEqual(fresh.errors, []); passed++; console.log("PASS stored media mask on initial " + name + " and refresh");
  } finally { await fresh.close(); }
}
console.log("Media browser: " + passed + " checks passed.");
