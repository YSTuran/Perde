import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
import { getDailyStatus } from "../dist/background/daily.js";
import { DEFAULT_DAILY, DAILY_KEY, nextDaily } from "../dist/shared/daily.js";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const footer = (await readFile(new URL("./composer.browser.mjs", import.meta.url), "utf8")).match(/^const footer = '(.*)';$/m)[1];
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace('<div id="pane-side">', '<section id="side"><div><input id="query" type="search" placeholder="Ara"></div><div id="pane-side">')
  .replace('<section class="conversation"', '</section><section class="conversation"')
  .replace("</section>\n</main>", footer + "</section>\n</main>")
  .replace('<div id="baseMessages" data-testid="conversation-panel-messages">', '<div id="baseMessages" data-testid="conversation-panel-messages"><p class="message-in"><span data-testid="image-thumb"><img id="photo" width="60" height="60"></span></p>');
const start = fixture.indexOf('<section class="conversation"'), end = fixture.indexOf("</section>", start) + "</section>".length;
const chat = fixture.slice(start, end);
// Synthetic layout using only fixed UI copy from the screenshot, never its contacts/messages.
// Deliberately no WhatsApp intro marker or heading tag: the screenshot cannot prove either.
const landing = '<section id="welcome" style="flex:1;padding:24px"><div id="downloadCard"><div id="downloadTitle"><span>Windows için WhatsApp\'ı</span><br> indirin</div><p>Sesli ve görüntülü arama, ekran paylaşımı ve daha fazlası gibi ek özelliklere erişin.</p><button id="download"><span>İndir</span></button></div><div>Belgeyi gönder · Kişi ekle · Arkadaş davet et · Meta AI\'a sor</div></section>';
const welcomeFixture = fixture.slice(0, start) + landing + fixture.slice(end);
const off = Object.fromEntries(Object.keys(DEFAULT_DAILY.masks).map(k => [k, false]));
let settings = DEFAULT_DAILY, passed = 0, b = await browserHarness(welcomeFixture, preload);
globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
  tabs: { async query() { return [{ id: 1 }]; }, async sendMessage() { return b.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'})"); } } };
function check(name, ok) { assert.equal(ok, true, name); passed++; console.log("PASS " + name); }
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
async function init() {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1200, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.evaluate("window.q=s=>document.querySelector(s);window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;" +
    "window.hidden=s=>{let n=q(s);if(getComputedStyle(n).visibility==='hidden')return true;while(n){if(getComputedStyle(n).opacity==='0')return true;n=n.parentElement}return false};window.chatHTML=" + JSON.stringify(chat) + ";window.landingHTML=" + JSON.stringify(landing));
}
async function apply(profile, masks) {
  settings = nextDaily(settings, profile, masks);
  await b.evaluate("testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:" + JSON.stringify(settings) + "})");
}
try {
  await init();
  for (const profile of ["shared", "intensive", "messageText", "media", "composer", "headerNames"]) {
    const preset = ["shared", "intensive"].includes(profile);
    await apply(preset ? profile : "custom", preset ? undefined : { ...off, [profile]: true });
    const report = await getDailyStatus();
    check("download welcome releases the curtain for " + profile,
      report.verifiedTabs === 1 && report.blockedTabs === 0 && report.unavailableTabs === 0 &&
      report.diagnostics.length === 0 && await b.evaluate("!document.body.inert && doc().phase==='ready'"));
    const active = preset ? ["header", "media", ...(profile === "intensive" ? ["message", "composer"] : [])] :
      [{ messageText: "message", headerNames: "header" }[profile] ?? profile];
    check("absent conversation is counted separately from protected regions for " + profile,
      active.every(area => report[area + "AbsentTabs"] === 1 && report[area + "VerifiedTabs"] === 0) &&
      (!preset || report.listVerifiedTabs === 1));
  }
  await apply("intensive");
  check("sidebar masks remain applied on the welcome screen", await b.evaluate("hidden('#known [data-testid=cell-frame-title] span') && hidden('#query')"));
  for (let cycle = 0; cycle < 3; cycle++) {
    check("opening a chat masks its content synchronously, cycle " + cycle, await b.evaluate("q('#welcome').remove();q('main').insertAdjacentHTML('beforeend',chatHTML);hidden('#baseMessages .selectable-text') && hidden('#photo') && hidden('#draft')"));
    await settle();
    check("opening a chat is revalidated by the observer, cycle " + cycle, await b.evaluate("!document.body.inert && doc().headerPhase==='ready' && doc().messagePhase==='ready' && doc().mediaPhase==='ready' && doc().composerPhase==='ready'"));
    await b.evaluate("q('#main').remove();q('main').insertAdjacentHTML('beforeend',landingHTML)"); await settle();
    check("closing a chat returns to absent without a stuck curtain, cycle " + cycle, await b.evaluate("!document.body.inert && doc().headerPhase==='absent' && doc().messagePhase==='absent' && doc().mediaPhase==='absent' && doc().composerPhase==='absent'"));
  }
  // Recognition is positive proof, not just the absence of #main.
  for (const [name, change] of [
    ["missing landing", "q('#welcome').remove()"],
    ["heading without a download control", "q('#download').remove()"],
    ["unrecognized copy", "q('#downloadTitle').textContent='Sentetik bilinmeyen ekran'"],
    ["hidden landing", "q('#welcome').hidden=true"],
    ["aria-hidden ancestor", "q('#welcome').setAttribute('aria-hidden','true')"],
    ["display-none ancestor", "q('#welcome').style.display='none'"],
    ["landing text inside the sidebar", "q('#pane-side').append(q('#welcome'))"],
    ["dialog with matching copy", "q('#welcome').setAttribute('role','dialog')"],
    ["stale welcome beside an incomplete chat", "q('main').insertAdjacentHTML('beforeend','<section id=main></section>')"],
    ["chat whose root identifier changed", "q('main').insertAdjacentHTML('beforeend',chatHTML);q('#main').id='changed-chat'"],
  ]) {
    await b.evaluate(change); await settle();
    check(name + " cannot bypass verification", await b.evaluate("document.body.inert && doc().phase==='blocked'"));
    await b.evaluate("q('#welcome')?.remove();q('#main')?.remove();q('#changed-chat')?.remove();q('main').insertAdjacentHTML('beforeend',landingHTML)"); await settle();
    check("recovery after " + name, await b.evaluate("!document.body.inert && doc().phase==='ready'"));
  }
  await b.evaluate("q('#downloadTitle').textContent='Download WhatsApp for Windows';q('#download').textContent='Download'"); await settle();
  check("English fixed download copy is recognized", await b.evaluate("!document.body.inert && doc().messagePhase==='absent'"));
  await b.evaluate("q('#downloadTitle').textContent='Windows için WhatsApp’ı indirin';q('#download').textContent='İndir'"); await settle();
  check("curly apostrophe and text changes are recognized", await b.evaluate("!document.body.inert && doc().messagePhase==='absent'"));
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await apply("shared");
  check("welcome recognition cannot release the full presentation lock", await b.evaluate("document.body.inert && document.documentElement.dataset.perdeState==='locked'"));
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  check("unlock keeps the selected daily profile on welcome", await b.evaluate("!document.body.inert && doc().mediaPhase==='absent' && doc().listPhase==='ready'"));
  await apply("intensive");
  const report = await getDailyStatus();
  await b.go("/popup/popup.html"); await b.waitFor("!document.querySelector('#checkDaily').disabled");
  await b.evaluate("testApp.status=()=>(" + JSON.stringify(report) + ");document.querySelector('#checkDaily').click()");
  await b.waitFor("!document.querySelector('#checkDaily').disabled");
  check("popup explains absent conversation without an unavailable or blocked warning", await b.evaluate("document.querySelector('#dailyStatus').textContent.includes('açık konuşma yok') && document.querySelector('#dailyStatus').className.includes('success') && !document.querySelector('#dailyStatus').className.includes('warning') && !document.querySelector('#dailyStatus').textContent.includes('güncel yanıt alınamadı')"));
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
// Fresh document and reload must work with Perde's own bootstrap visibility:hidden.
b = await browserHarness(welcomeFixture, preload.replace('profile:"off"', 'profile:"intensive"'));
try {
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
  check("stored intensive profile accepts download welcome at document start", await b.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.composerPhase==='absent'"));
  await b.call("Page.reload");
  await b.waitFor("document.readyState==='complete' && document.documentElement.dataset.perdeDailyReady==='true' && !document.body.inert");
  check("reload with intensive does not deadlock under bootstrap curtain", await b.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.mediaPhase==='absent'"));
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
console.log("PASS " + passed + " welcome browser checks");
