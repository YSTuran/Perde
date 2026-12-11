import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const panel = '<aside id="panel" data-testid="drawer-right"><header><button id="infoClose" data-testid="btn-closer-drawer" aria-label="Kapat"><span data-icon="x">Kapat</span></button><b id="outsideName">Sentetik kişi başlığı</b></header><div id="info" data-testid="chat-info-drawer"><img id="infoPhoto" width="100" height="100"><h2 id="infoName">Sentetik kişi/grup</h2><p id="number">Sentetik telefon</p><p id="description">Sentetik açıklama 🟢</p><input id="memberQuery" placeholder="Katılımcı ara" value="Sentetik üye"><ul><li id="member">Sentetik grup üyesi</li></ul><button id="danger">Sil / gruptan ayrıl</button><button id="back" aria-label="Geri"><span data-icon="back">Geri</span></button></div></aside>';
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace('<div id="pane-side">', '<section id="side"><div><input id="globalQuery" type="search" placeholder="Ara"></div><div id="pane-side">')
  .replace('<section class="conversation"', '</section><section class="conversation"')
  .replace("</style>", '#panel{position:fixed;inset:0 0 0 auto;width:350px;background:white;padding:20px;z-index:5}#panel header{display:flex;gap:15px;padding:8px}button{min-width:36px;min-height:36px}#info{height:650px}#side{width:350px}#popup{padding:30px;min-width:250px;min-height:150px;background:white}#popup::backdrop{background:#ddd}</style>');
const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: true };
let b = await browserHarness(fixture, preload), passed = 0;
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
const apply = (choices = masks) => b.evaluate("testApp.apply('custom'," + JSON.stringify(choices) + ")");
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name); passed++; console.log("PASS " + name);
}
async function click(selector) {
  const p = await b.evaluate("(()=>{const r=document.querySelector(" + JSON.stringify(selector) + ").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
  for (const type of ["mousePressed", "mouseReleased"]) await b.call("Input.dispatchMouseEvent", { type, ...p, button: "left", clickCount: 1 });
}
async function init() {
  await b.evaluate(`window.q=s=>document.querySelector(s);
    window.hidden=s=>{let n=q(s);if(getComputedStyle(n).visibility==='hidden')return true;while(n){if(getComputedStyle(n).opacity==='0')return true;n=n.parentElement}return false};
    window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    window.panelHTML=` + JSON.stringify(panel) + `;window.actions=0;window.backs=0;
    window.openInfo=()=>{document.body.insertAdjacentHTML('beforeend',panelHTML);q('#infoClose').onclick=()=>q('#panel').remove();q('#danger').onclick=()=>actions++;q('#back').onclick=()=>backs++;};
    window.openPopup=(type='dialog')=>{const p=document.createElement(type==='dialog'?'dialog':'div');p.id='popup';p.innerHTML='<button id="popupClose" aria-label="Kapat"><span data-icon="x">Kapat</span></button><h2 id="popupName">Sentetik üye bilgisi</h2><img id="popupPhoto" width="80" height="80"><button id="confirm">Kaydet / onayla</button>';
      q('#panel').append(p);p.querySelector('#popupClose').onclick=()=>p.remove();p.querySelector('#confirm').onclick=()=>actions++;
      if(type==='dialog')p.showModal();else{p.setAttribute('popover','auto');p.showPopover()}return p;};`);
}
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1200, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
  await apply();
  await check("no open panel is absent and ordinary chat remains visible", "doc().infoPhase==='absent' && !hidden('#known') && !hidden('#baseMessages .selectable-text')");
  await check("new info panel is covered synchronously, including its header outside the info body", "openInfo();hidden('#outsideName') && hidden('#infoName') && hidden('#number') && hidden('#memberQuery')");
  await settle();
  await check("contact/group contents are hidden with only close/back controls restored", "doc().infoPhase==='ready' && hidden('#infoPhoto') && hidden('#member') && hidden('#description') && hidden('#danger') && !hidden('#infoClose') && !hidden('#back')");
  await check("panel preserves fixed layout and supplies an opaque cover", "getComputedStyle(q('#panel')).position==='fixed' && getComputedStyle(q('#panel'),'::before').visibility==='visible'");
  await click("#back");
  await check("native back handler works without revealing information", "backs===1 && actions===0 && hidden('#number')");
  await check("hidden destructive control cannot receive keyboard focus", "q('#danger').focus();document.activeElement!==q('#danger') && actions===0");
  await b.evaluate("q('#info').insertAdjacentHTML('beforeend','<div id=\"lateMember\">Sentetik yeni üye 🟢</div>')");
  await check("new member details stay hidden", "hidden('#lateMember')");
  console.log("SCREENSHOT " + await b.screenshot("info-panel"));
  await b.evaluate("openPopup()");
  await settle();
  await check("nested native dialog masks member/name/photo and preserves only dismissal", "doc().infoPhase==='ready' && hidden('#popupName') && hidden('#popupPhoto') && hidden('#confirm') && !hidden('#popupClose')");
  console.log("SCREENSHOT " + await b.screenshot("info-dialog"));
  await click("#popupClose");
  await check("native modal close works and keeps the underlying info panel masked", "!q('#popup') && hidden('#infoName') && actions===0");
  await b.evaluate("openPopup('popover')");
  await settle();
  await check("top-layer popover uses the same protection", "doc().infoPhase==='ready' && hidden('#popupName') && !hidden('#popupClose')");
  await b.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await settle();
  await check("native Escape can dismiss the popover", "!q('#popup').matches(':popover-open') && hidden('#infoName')");
  await b.evaluate("q('#popup').remove();openPopup()");
  await apply({ ...masks, media: true, search: true });
  await check("info owns shared dialogs so search/media cannot expose its fields or disable dismissal", "doc().infoPhase==='ready' && hidden('#memberQuery') && !hidden('#popupClose') && !q('#popup').hasAttribute('data-perde-media') && !q('#panel').hasAttribute('data-perde-search-surface')");
  await apply({ ...masks, media: true, search: true, infoPanels: false });
  await check("turning only info off leaves the media mask protecting the existing dialog", "doc().infoPhase==='off' && hidden('#popupName') && q('#popup').dataset.perdeMedia==='viewer'");
  await apply({ ...masks, media: true, search: true });
  await check("reenabling info reclaims the dialog without stale media markers", "doc().infoPhase==='ready' && !q('#popup').hasAttribute('data-perde-media') && hidden('#popupName') && !hidden('#popupClose')");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("the extension curtain itself is never masked", "getComputedStyle(q('#perde-protection-root')).visibility!=='hidden' && getComputedStyle(q('#perde-protection-root')).opacity!=='0'");
  await check("full curtain overrides top-layer info surfaces and every restored dismissal", "document.body.inert && getComputedStyle(q('#popup')).opacity==='0' && getComputedStyle(q('#popupClose')).opacity==='0'");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  await check("unlock resumes daily panel protection", "!document.body.inert && hidden('#popupName') && !hidden('#popupClose')");
  await b.evaluate("q('#popup').remove()");
  await apply();
  await b.evaluate("q('#infoClose').insertAdjacentHTML('afterend','<button id=duplicate aria-label=Kapat>Kapat</button>')");
  await check("ambiguous duplicate close controls stay hidden", "doc().infoPhase==='partial' && hidden('#infoClose') && hidden('#duplicate') && !hidden('#back')");
  await b.evaluate("q('#duplicate').remove()");
  await b.evaluate("q('#infoClose').title='Sentetik özel telefon'");
  await check("untrusted native tooltip is never restored", "doc().infoPhase==='partial' && hidden('#infoClose') && hidden('#number')");
  await b.evaluate("q('#infoClose').removeAttribute('title');q('#infoClose').parentElement.title='Sentetik özel ad'");
  await check("tooltip on a control ancestor also keeps that control hidden", "doc().infoPhase==='partial' && hidden('#infoClose')");
  await b.evaluate("q('#infoClose').parentElement.removeAttribute('title');q('#infoClose').disabled=true");
  await check("disabled controls cannot be represented as usable dismissal", "doc().infoPhase==='partial' && hidden('#infoClose')");
  await b.evaluate("q('#infoClose').disabled=false;q('#panel').removeAttribute('data-testid');q('#info').removeAttribute('data-testid')");
  await settle();
  await check("recycled panel losing all native selectors remains opaque", "doc().infoPhase==='partial' && hidden('#infoName') && q('#panel').hasAttribute('data-perde-info-surface')");
  await b.evaluate("q('#panel').remove();openInfo();q('#infoClose').remove();q('#back').remove()");
  await check("missing dismissal leaves the panel hidden with partial status", "doc().infoPhase==='partial' && hidden('#number')");
  await b.evaluate("q('#panel').remove()");
  await settle();
  await check("closing the last panel clears context and reports absent", "doc().infoPhase==='absent' && document.documentElement.dataset.perdeInfoContext==='false'");
  await b.evaluate("document.body.insertAdjacentHTML('beforeend','<section id=standalone data-testid=profile-picture-viewer><button id=standaloneClose aria-label=Kapat>Kapat</button><img id=standalonePhoto width=100 height=100></section>')");
  await check("standalone profile viewer is protected without an open drawer", "doc().infoPhase==='ready' && hidden('#standalonePhoto') && !hidden('#standaloneClose')");
  await b.evaluate("q('#standalone').remove()");
  await b.evaluate("q('#headerIdentity').click()");
  await check("information-opening intent covers the page while a late panel loads", "doc().infoPhase==='pending' && document.body.inert");
  await b.evaluate("openInfo()");
  await settle();
  await check("late panel recovers without disabling the mask", "doc().infoPhase==='ready' && !document.body.inert && hidden('#infoName')");
  await b.evaluate("q('#panel').innerHTML='<header><button id=\"searchClose\" aria-label=\"Kapat\">Kapat</button><div><input id=\"chatQuery\" type=\"text\" placeholder=\"Mesajlarda ara\" value=\"Sentetik arama\"></div></header><div data-testid=\"search-results\"><div role=\"listitem\"><span id=\"searchText\">Sentetik sonuç</span></div></div>'");
  await settle();
  await check("reused right drawer can become search without being mistaken for info", "doc().infoPhase==='absent' && !hidden('#chatQuery') && !q('#panel').hasAttribute('data-perde-info-surface')");
  await apply({ ...masks, search: true });
  await check("search still applies its own independent protection", "doc().searchPhase==='ready' && hidden('#chatQuery') && hidden('#searchText') && !hidden('#searchClose')");
  await b.evaluate("q('#panel').remove();openInfo()");
  await settle();
  await check("search-to-info handoff cannot restore a participant input", "doc().infoPhase==='ready' && hidden('#memberQuery') && !q('#panel').hasAttribute('data-perde-search-surface')");
  await apply();
  await b.evaluate("window.infoScans=0;const oldInfo=perdeDailyPanels.evaluate;perdeDailyPanels.evaluate=(m)=>{infoScans++;return oldInfo(m)};for(let i=0;i<100;i++)q('#baseMessages .selectable-text').textContent='Sentetik mesaj '+i");
  await settle();
  await check("ordinary conversation updates do not rescan panels", "infoScans===0 && hidden('#infoName')");
  await b.evaluate("testApp.apply('shared')");
  await check("shared preset leaves info masking off", "doc().infoPhase==='off' && !hidden('#infoName')");
  await b.evaluate("testApp.apply('custom')");
  await check("custom panel choice survives the preset switch", "doc().infoPhase==='ready' && hidden('#infoName')");
  await b.evaluate("testApp.apply('off')");
  await check("off restores original contents and removes all owned markers", "!hidden('#infoName') && q('#memberQuery').value==='Sentetik üye' && !q('[data-perde-info-surface]') && !q('[data-perde-info-control]')");
  await b.go("/popup/popup.html"); await b.waitFor("!document.querySelector('#dailyInfoPanels').disabled");
  await b.evaluate("document.querySelector('#dailyInfoPanels').click()");
  await b.waitFor("testApp.daily.masks.infoPanels===true && !document.querySelector('#dailyInfoPanels').disabled");
  await check("popup saves the independent preference and shows panel verification", "testApp.daily.profile==='custom' && document.querySelector('#dailyStatus').textContent.includes('Bilgi panelleri: 1/1')");
  await check("intensive preset is available alongside independent masks", "!document.querySelector('option[value=intensive]').disabled");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
b = await browserHarness(fixture.replace("</body>", panel + "</body>"), preload.replace('profile:"off"', 'profile:"custom"').replace("infoPanels:false", "infoPanels:true"));
try {
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
  await check("saved preference covers a panel restored on reload", "doc().infoPhase==='ready' && hidden('#number') && hidden('#infoPhoto') && !document.body.inert");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
console.log("PASS " + passed + " information panel browser checks");
