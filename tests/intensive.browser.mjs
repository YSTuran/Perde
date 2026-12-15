import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const footer = (await readFile(new URL("./composer.browser.mjs", import.meta.url), "utf8")).match(/^const footer = '(.*)';$/m)[1];
const panel = (await readFile(new URL("./panels.browser.mjs", import.meta.url), "utf8")).match(/^const panel = '(.*)';$/m)[1];
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace('<div id="pane-side">', '<section id="side"><div><input id="query" type="search" placeholder="Ara"></div><div id="pane-side">')
  .replace('<section class="conversation"', '</section><section class="conversation"')
  .replace("</section>\n</main>", footer + "</section>\n</main>")
  .replace('<div id="baseMessages" data-testid="conversation-panel-messages">', '<div id="baseMessages" data-testid="conversation-panel-messages"><p class="message-in"><span data-testid="image-thumb"><img id="photo" width="60" height="60"></span><span class="selectable-text" id="caption">Sentetik açıklama</span></p>')
  .replace("</style>", '#side{width:350px}footer{padding:15px}#draft{min-height:40px}#send{width:48px;height:44px}#panel,#drawer{position:fixed;right:0;top:0;width:320px;height:100vh;background:white;padding:16px}button{min-width:36px;min-height:36px}</style>');
const keys = ["names", "avatars", "previews", "headerNames", "headerAvatars", "messageText", "media", "composer", "search", "infoPanels"];
const choices = Object.fromEntries(keys.map((key) => [key, key === "names"]));
let b = await browserHarness(fixture, preload), passed = 0;
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name); passed++; console.log("PASS " + name);
}
async function init() {
  await b.evaluate("window.q=s=>document.querySelector(s);window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;" +
    "window.hidden=s=>{let n=q(s);if(getComputedStyle(n).visibility==='hidden')return true;while(n){if(getComputedStyle(n).opacity==='0')return true;n=n.parentElement}return false};" +
    "window.panelHTML=" + JSON.stringify(panel) + ";window.savedChoices=" + JSON.stringify(choices) + ";" +
    "window.openInfo=()=>{document.body.insertAdjacentHTML('beforeend',panelHTML);q('#infoClose').onclick=()=>q('#panel').remove()};" +
    "window.originalFooter=q('footer').outerHTML;");
}
async function select(profile) {
  await b.evaluate("q('#dailyProfile').value=" + JSON.stringify(profile) + ";q('#dailyProfile').dispatchEvent(new Event('change'))");
  await b.waitFor("!document.querySelector('#dailyProfile').disabled && testApp.daily.profile===" + JSON.stringify(profile));
}
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1200, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
  await b.evaluate("testApp.apply('custom',savedChoices);testApp.apply('intensive')");
  await check("all daily regions activate together without a full-page block", "doc().phase==='ready' && ['listPhase','headerPhase','messagePhase','mediaPhase','composerPhase','searchPhase'].every(k=>doc()[k]==='ready') && doc().infoPhase==='absent' && !document.body.inert");
  await check("list, header, messages, media, draft and query are all hidden", "['#known [data-testid=cell-frame-title] span','#known .avatar span','#known [data-testid=cell-frame-secondary] span','#headerIdentity','#headerPhoto','#baseMessages .selectable-text','#photo','#caption','#draft','#reply','#query'].every(hidden)");
  await check("intensive leaves saved custom choices intact", "JSON.stringify(testApp.daily.masks)===JSON.stringify(savedChoices)");
  await b.evaluate("q('#draft').focus()");
  await b.call("Input.insertText", { text: "Sentetik yeni taslak" });
  await check("native drafting remains editable while masked", "q('#draft').textContent.includes('Sentetik yeni taslak') && hidden('#draft') && !hidden('#send') && document.activeElement===q('#draft')");
  await check("new message text and media are immediately concealed", "q('#baseMessages').insertAdjacentHTML('beforeend','<p class=message-out><span id=newText class=selectable-text>Sentetik yeni mesaj</span><img id=newPhoto width=40 height=40></p>');hidden('#newText') && hidden('#newPhoto')");
  await b.evaluate("q('#query').focus()");
  await b.call("Input.insertText", { text: "Sentetik sorgu" }); await settle();
  await check("global search takes over the list without reopening other regions", "doc().listPhase==='covered' && doc().searchPhase==='ready' && hidden('#query') && hidden('#known [data-testid=cell-frame-title] span') && hidden('#headerIdentity') && hidden('#draft')");
  await b.evaluate("q('#query').value='';q('#query').blur();q('#query').dispatchEvent(new Event('input',{bubbles:true}))"); await settle();
  await check("clearing search restores the normal masked list", "doc().listPhase==='ready' && hidden('#known [data-testid=cell-frame-title] span')");
  console.log("SCREENSHOT " + await b.screenshot("intensive-chat"));
  await b.evaluate("openInfo()"); await settle();
  await check("info panel and participant input stay hidden with a usable close", "doc().infoPhase==='ready' && hidden('#infoName') && hidden('#memberQuery') && hidden('#member') && !hidden('#infoClose')");
  await b.evaluate("const d=document.createElement('dialog');d.id='modal';d.innerHTML='<button id=modalClose aria-label=Kapat>Kapat</button><p id=modalText>Sentetik üye</p>';q('#panel').append(d);d.showModal()");
  await settle();
  await check("related native modal works with all ten masks enabled", "doc().infoPhase==='ready' && hidden('#modalText') && !hidden('#modalClose')");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("full curtain overrides intensive and top-layer controls", "document.body.inert && getComputedStyle(q('#modal')).opacity==='0' && getComputedStyle(q('#perde-protection-root')).visibility==='visible'");
  await b.evaluate("testApp.apply('off')");
  await check("turning daily privacy off cannot unlock the full curtain", "document.body.inert && document.documentElement.dataset.perdeState==='locked' && hidden('#modalText')");
  await b.evaluate("testApp.apply('intensive');testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  await check("unlock resumes the current intensive profile", "!document.body.inert && hidden('#modalText') && !hidden('#modalClose') && hidden('#draft')");
  await b.evaluate("q('#modal').remove();q('#infoClose').click()");
  await settle();
  await b.evaluate("document.body.insertAdjacentHTML('beforeend','<aside id=drawer data-testid=drawer-right><header><button id=searchClose aria-label=Kapat>Kapat</button><div><input id=chatQuery type=text placeholder=\"Mesajlarda ara\"></div></header><div data-testid=search-results><div role=listitem><span id=resultText>Sentetik sonuç</span></div></div></aside>')");
  await settle();
  await check("in-chat search remains its own masked surface", "doc().infoPhase==='absent' && doc().searchPhase==='ready' && hidden('#chatQuery') && hidden('#resultText') && !hidden('#searchClose')");
  await b.evaluate("q('#drawer').remove();testApp.apply('shared')");
  await check("shared restores its documented scope", "doc().messagePhase==='off' && doc().composerPhase==='off' && doc().searchPhase==='off' && doc().infoPhase==='off' && hidden('#headerIdentity') && hidden('#photo') && !hidden('#draft')");
  await b.evaluate("testApp.apply('custom')");
  await check("returning to custom restores the original single choice", "hidden('#known [data-testid=cell-frame-title] span') && !hidden('#headerIdentity') && !hidden('#photo') && !hidden('#draft') && doc().infoPhase==='off'");
  await b.evaluate("testApp.apply('intensive');testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:{...testApp.daily,profile:'off',revision:0}})");
  await check("a delayed old off response cannot disable intensive", "hidden('#draft') && hidden('#headerIdentity') && doc().searchPhase==='ready'");
  await b.evaluate("q('footer').remove()"); await settle();
  await check("missing required region keeps fail-closed behavior", "doc().composerPhase==='pending' && document.body.inert");
  await b.evaluate("q('#main').insertAdjacentHTML('beforeend',originalFooter)"); await settle();
  await check("a recovered region resumes intensive without changing preferences", "doc().composerPhase==='ready' && !document.body.inert && hidden('#draft') && testApp.daily.profile==='intensive'");
  await b.call("Emulation.setDeviceMetricsOverride", { width: 520, height: 600, deviceScaleFactor: 1, mobile: false });
  await b.go("/popup/popup.html"); await b.waitFor("!document.querySelector('#dailyProfile').disabled");
  await b.evaluate("window.q=s=>document.querySelector(s);testApp.daily.masks=" + JSON.stringify(choices) + ";window.controls=[...document.querySelectorAll('#dailyMaskOptions .daily-masks input')]");
  await select("intensive");
  await check("popup selects all ten checkboxes without overwriting custom storage", "controls.length===10 && controls.every(n=>n.checked&&!n.disabled) && testApp.daily.masks.names && !testApp.daily.masks.media");
  await check("intensive label fits the fixed popup", "document.documentElement.scrollWidth<=innerWidth && q('#dailyProfile').getBoundingClientRect().right<=innerWidth");
  console.log("SCREENSHOT " + await b.screenshot("intensive-popup"));
  await select("custom");
  await check("popup restores saved custom choices after intensive", "q('#dailyNames').checked && controls.filter(n=>n.checked).length===1");
  await select("intensive");
  await b.evaluate("q('#dailyMedia').click()"); await b.waitFor("!document.querySelector('#dailyMedia').disabled");
  await check("editing one intensive checkbox creates custom from the visible preset", "testApp.daily.profile==='custom' && !testApp.daily.masks.media && Object.entries(testApp.daily.masks).every(([k,v])=>k==='media'||v===true)");
  await select("intensive"); await select("off"); await select("custom");
  await check("edited custom choices survive further preset switches", "!q('#dailyMedia').checked && controls.filter(n=>n.checked).length===9");
  await select("intensive");
  await b.evaluate("testApp.unavailable=true;q('#checkDaily').click()"); await b.waitFor("!document.querySelector('#checkDaily').disabled");
  await check("unavailable tabs remain a warning under intensive", "q('#dailyStatus').className.includes('warning') && q('#dailyStatus').textContent.includes('yenileyin')");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
b = await browserHarness(fixture.replace("</body>", panel + "</body>"), preload.replace('profile:"off"', 'profile:"intensive"'));
try {
  for (let i = 0; i < 2; i++) {
    await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
    await check(i ? "reload reapplies saved intensive protection" : "initial load applies saved intensive even with false custom flags",
      "doc().phase==='ready' && hidden('#draft') && hidden('#photo') && hidden('#infoName') && !document.body.inert");
  }
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
console.log("PASS " + passed + " intensive browser checks");
