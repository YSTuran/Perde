import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (.*);$/m)[1]);
const fixture = JSON.parse(source.match(/^const fixture = (.*);$/m)[1]);
const browser = await browserHarness(fixture, preload);
const settle = () => browser.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
const status = () => browser.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument");
try {
  await browser.go("/fixture");
  await browser.evaluate(`(() => {
    const photo = document.querySelector('#fallback img');
    const initials = document.createElement('div'); initials.className='avatar';
    initials.innerHTML='<span>GG</span>'; photo.replaceWith(initials);
    document.querySelector('#baseMessages').innerHTML='<div role="application"><div role="row"><span class="selectable-text">Sentetik mesaj</span></div></div>';
    document.querySelector('#main').insertAdjacentHTML('beforeend','<footer><div contenteditable="true">Taslak</div><span data-icon="microphone"></span></footer>');
    document.body.insertAdjacentHTML('beforeend','<div role="dialog" id="offscreen" style="position:fixed;left:200vw;top:0;width:300px;height:200px">Kapalı panel</div>');
    testApp.apply('intensive');
  })()`);
  await settle();
  let s = await status();
  assert.equal(s.listPhase, "ready", "initials-only avatar");
  assert.equal(s.messagePhase, "ready", "role-based message rows");
  assert.equal(s.mediaPhase, "ready", "closed dialog is ignored");
  assert.equal(s.composerPhase, "ready", "microphone without button");
  assert.equal(s.infoPhase, "absent", "offscreen dialog is not an open info panel");
  assert.equal(await browser.evaluate("document.querySelector('#fallback .avatar').hasAttribute('data-perde-daily-mask')"), true);
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('#baseMessages .selectable-text')).visibility"), "hidden");
  await browser.evaluate("document.querySelector('footer [data-icon]').outerHTML='<span data-icon=send></span>'");
  await settle();
  s = await status();
  assert.equal(s.composerPhase, "ready", "standalone send icon");
  assert.equal(await browser.evaluate("document.querySelector('footer [data-icon=send]').hasAttribute('data-perde-composer')"), true);
  const report = await browser.evaluate("testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure");
  assert.equal(report.messageRoleRows, 1);
  assert.equal(report.sendIcons, 1);
  assert.ok(!JSON.stringify(report).includes("Sentetik"));
  // A conversation can have msg-container rows, no legacy row classes and no icon IDs.
  await browser.evaluate(`(() => {
    document.querySelector('#headerPhoto').innerHTML='<span style="display:block;width:44px;height:44px">AB</span>';
    document.querySelector('#baseMessages').innerHTML='<div role="separator"><span>Bugün</span></div>' +
      '<div data-testid="msg-container"><span class="selectable-text">Örnek</span></div>'.repeat(10);
    document.querySelector('#pane-side').insertAdjacentHTML('afterbegin','<div role="separator">Sabitlenenler</div>');
    document.querySelector('footer [data-icon]').outerHTML='<button aria-label="Sesli mesaj kaydet"></button>';
  })()`);
  s = await status();
  for (const key of ["headerPhase", "messagePhase", "mediaPhase", "listPhase", "composerPhase"])
    assert.equal(s[key], "ready", key);
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('#headerPhoto span')).visibility"), "hidden");
  assert.equal(await browser.evaluate("getComputedStyle(document.querySelector('#baseMessages [role=separator]')).visibility"), "hidden");
  assert.equal(await browser.evaluate("testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure.maskedMessageRows"), 10);
  await browser.evaluate("document.querySelector('#headerPhoto').after(document.querySelector('#headerPhoto').cloneNode(true)); document.querySelector('#main header').style.gap='0px'; document.querySelectorAll('#headerPhoto')[1].style.marginLeft='-44px'");
  s = await status();
  assert.equal(s.headerIssue, "avatar", "ambiguous initials keep the header covered");
  assert.equal(await browser.evaluate("testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure.headerAvatarCandidates"), 2);
  await browser.evaluate("document.querySelector('#pane-side').insertAdjacentHTML('beforeend','<div>Başka içerik</div>'); document.querySelector('#baseMessages [role=separator]').insertAdjacentHTML('beforeend','<button>Ek öğe</button>')");
  s = await status();
  for (const key of ["listPhase","messagePhase","mediaPhase"]) assert.equal(s[key], "partial", key);
  assert.equal(s.blockedRows, 1);
  assert.equal(s.partialRowsOnly, true);
  await browser.evaluate("document.querySelector('#offscreen').style.left='0px'");
  assert.equal((await status()).partialRowsOnly, undefined, "unverified viewer controls still need attention");
  assert.equal(await browser.evaluate("testApp.send({kind:'GET_DAILY_STRUCTURE'}).dailyStructure.blockedChatRows"), 0);
  await browser.evaluate("document.querySelector('footer button').outerHTML='<button title=Gönder></button>'");
  assert.equal((await status()).composerPhase, "ready");
  assert.equal(await browser.evaluate("document.querySelector('footer button').dataset.perdeComposer"), "send");
  await browser.go("/popup/popup.html");
  await browser.evaluate(`const baseStatus=testApp.status; testApp.status=()=>({...baseStatus(),settings:{...testApp.daily,profile:'intensive'},
    verifiedTabs:0,partialTabs:1,hiddenItemsOnly:true,listVerifiedTabs:0,listPartialTabs:1,messageVerifiedTabs:0,messagePartialTabs:1,
    headerVerifiedTabs:0,headerPartialTabs:1,mediaVerifiedTabs:0,mediaPartialTabs:1,
    infoVerifiedTabs:0,infoAbsentTabs:1}); document.getElementById('checkDaily').click()`);
  await browser.waitFor("document.getElementById('dailyStatus').textContent.includes('sekmede açık bilgi paneli yok')");
  const popup = await browser.evaluate("document.getElementById('dailyStatus').textContent");
  assert.ok(popup.includes("Mesajlar: 1 sekmede kısmen doğrulandı."));
  assert.ok(!popup.includes("Bilgi panelleri: 0/1"));
  assert.ok(!popup.includes("profili kapatabilirsiniz"));
  const tones = () => browser.evaluate("['dailyStatus','dailyQuickStatus','statusBadge'].map(id=>document.getElementById(id).className)");
  assert.ok((await tones()).every(c => c.endsWith("--info")));
  assert.equal(await browser.evaluate("document.getElementById('menuNoticeText').textContent.includes('Gizlilik') && !document.getElementById('menuNotice').hidden"), false);
  await browser.evaluate(`const previous = testApp.status;
    testApp.status = () => ({...previous(), totalTabs:2, hiddenItemsOnly:false, unavailableTabs:1});
    document.getElementById('checkDaily').click()`);
  await browser.waitFor("document.getElementById('dailyStatus').textContent.includes('güncel yanıt alınamadı')");
  assert.ok((await tones()).every(c => c.endsWith("--warning")));
  assert.deepEqual(browser.errors, []);
  console.log("PASS: initials, role rows, composer icons and offscreen dialogs");
} finally { await browser.close(); }
