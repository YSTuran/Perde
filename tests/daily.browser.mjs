import assert from "node:assert/strict";
import { browserHarness } from "./helpers/browser.mjs";
const fixture = "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\">\n<link rel=\"stylesheet\" href=\"/content/whatsapp.css\"><link rel=\"stylesheet\" href=\"/content/daily.css\"><link rel=\"stylesheet\" href=\"/content/messages.css\"><link rel=\"stylesheet\" href=\"/content/media.css\"><link rel=\"stylesheet\" href=\"/content/composer.css\"><link rel=\"stylesheet\" href=\"/content/search.css\"><link rel=\"stylesheet\" href=\"/content/panels.css\">\n<style>body{margin:0;font:15px system-ui;background:#f5f4ee;color:#18322d}header{padding:24px;border-bottom:1px solid #ccd9d0}main{display:flex}#pane-side{width:350px;border-right:1px solid #ccd9d0}.chat{display:flex;gap:12px;padding:18px;border-bottom:1px solid #ccd9d0;cursor:pointer}.avatar{width:44px;height:44px;border-radius:50%;background:#9ac4b3;flex-shrink:0}.detail{flex:1}[data-testid=\"cell-frame-title\"]{font-weight:700;margin:0 0 8px}[data-testid=\"cell-frame-secondary\"]{font-size:12px}[data-testid=\"cell-frame-label\"]{font-size:12px}.conversation{padding:32px;flex:1}.bubble{background:#e1efe3;border-radius:12px;padding:18px;max-width:350px}</style>\n<script src=\"/content/daily-welcome.js\"></script><script src=\"/content/daily-header.js\"></script><script src=\"/content/daily-panels.js\"></script><script src=\"/content/daily-messages.js\"></script><script src=\"/content/daily-media.js\"></script><script src=\"/content/daily-composer.js\"></script><script src=\"/content/daily-search.js\"></script><script src=\"/content/daily.js\"></script><script src=\"/content/whatsapp.js\"></script></head>\n<body><header><b>Perde · sentetik sohbet listesi</b> — gerçek hesap/veri kullanılmaz</header><main>\n<div id=\"pane-side\"><div class=\"chat\" role=\"row\" id=\"known\"><div data-testid=\"cell-frame-avatar\" class=\"avatar\"><span>AA</span></div>\n<div class=\"detail\" role=\"listitem\"><div data-testid=\"cell-frame-title\" title=\"Örnek Kişi\"><span>Örnek Kişi</span></div>\n<div data-testid=\"cell-frame-secondary\"><span>Yarın saat üçte görüşelim.</span></div></div></div>\n<div class=\"chat\" role=\"row\" id=\"fallback\"><img class=\"avatar\" alt=\"\" src=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44'%3E%3Crect width='44' height='44' fill='%237bada0'/%3E%3C/svg%3E\">\n<div class=\"detail\"><div data-testid=\"cell-frame-title\">Örnek Grup</div><div data-testid=\"cell-frame-label\">3 kişi</div><div data-testid=\"cell-frame-secondary\">Deneme mesajı</div></div></div></div>\n<section class=\"conversation\" id=\"main\"><header style=\"display:flex;align-items:center;gap:12px;padding:8px\"><div id=\"headerPhoto\" role=\"button\"><img width=\"44\" height=\"44\" alt=\"\" src=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44'%3E%3Crect width='44' height='44' fill='%237bada0'/%3E%3C/svg%3E\"></div><div id=\"headerIdentity\" role=\"button\" title=\"Örnek Kişi\"><span data-testid=\"conversation-info-header-chat-title\">Örnek Kişi</span><div id=\"headerSubtitle\">çevrimiçi</div></div><div id=\"headerControls\"><button title=\"Ara\"><span data-icon=\"search\">⌕</span></button><button title=\"Menü\"><span data-icon=\"menu\">⋮</span></button></div></header><h2>Açık konuşma</h2><div id=\"baseMessages\" data-testid=\"conversation-panel-messages\"><p class=\"bubble message-in\"><span class=\"selectable-text\">Bu alan günlük profilin ilk aşamasında maskelenmez. Sunum kilidi tüm sayfayı kapatır.</span></p></div></section>\n</main></body></html>";
const preload = "(() => {\nconst listeners=[], storage=[];\nconst app = window.testApp = { requests:[], daily:{schemaVersion:7,revision:0,profile:\"off\",masks:{names:true,avatars:true,previews:true,headerNames:false,headerAvatars:false,messageText:false,media:false,composer:false,search:false,infoPanels:false}},\n  state:{schemaVersion:1,mode:\"unlocked\",revision:1,updatedAt:1}, fail:false, unavailable:false };\napp.send = (message) => { let reply; for(const listener of listeners) listener(message,{id:\"test-extension\"},value=>{reply=value}); return reply; };\napp.status = () => ({settings:structuredClone(app.daily), totalTabs:1,verifiedTabs:app.unavailable?0:1,partialTabs:0,blockedTabs:0,unavailableTabs:app.unavailable?1:0,listVerifiedTabs:app.unavailable?0:1,headerVerifiedTabs:app.unavailable?0:1,headerAbsentTabs:0,headerBlockedTabs:0,headerPartialTabs:0,messageVerifiedTabs:0,messagePartialTabs:0,messageBlockedTabs:0,messageAbsentTabs:0,mediaVerifiedTabs:app.unavailable?0:1,mediaPartialTabs:0,mediaBlockedTabs:0,mediaAbsentTabs:0,composerVerifiedTabs:app.unavailable?0:1,composerPartialTabs:0,composerBlockedTabs:0,composerAbsentTabs:0,searchVerifiedTabs:app.unavailable?0:1,searchPartialTabs:0,searchBlockedTabs:0,searchAbsentTabs:0,infoVerifiedTabs:app.unavailable?0:1,infoPartialTabs:0,infoBlockedTabs:0,infoAbsentTabs:0});\napp.apply = (profile,masks) => { app.daily={...app.daily,revision:app.daily.revision+1,profile,masks:masks??app.daily.masks};\n  return app.send({kind:\"APPLY_DAILY_SETTINGS\",settings:structuredClone(app.daily)}); };\napp.changeStorage = (value) => storage.forEach(listener=>listener({\"perde.daily.settings.v1\":{newValue:value}},\"local\"));\nwindow.chrome={runtime:{id:\"test-extension\",onMessage:{addListener(fn){listeners.push(fn)}},\nasync sendMessage(message) {\n app.requests.push(structuredClone(message));\n if(message.kind===\"GET_STATE\")return {ok:true,state:app.state};\n if(message.kind===\"GET_DAILY_SETTINGS\")return {ok:true,dailySettings:structuredClone(app.daily)};\n if(message.kind===\"GET_DAILY_STATUS\"){if(app.fail)throw new Error(\"Worker missing\");return {ok:true,daily:app.status()};}\n if(message.kind===\"SET_DAILY_SETTINGS\"){\n  app.daily={...app.daily,revision:app.daily.revision+1,profile:message.profile,masks:message.masks??app.daily.masks};return {ok:true,daily:app.status()};\n }\n if(message.kind===\"GET_PRESENTATION_STATUS\")return {ok:true,presentation:{phase:\"empty\",captureBusy:false,unverified:false}};\n if(message.kind===\"GET_PRESENTATION_TARGETS\")return {ok:true,targets:[]};\n return {ok:false,error:\"Synthetic integration unavailable\"};\n}},storage:{onChanged:{addListener(fn){storage.push(fn)}}}};\n})();";
const browser = await browserHarness(fixture, preload);
let passed = 0;
async function check(label, expression) {
  const result = await browser.evaluate(expression);
  assert.equal(result, true, label + ": " + JSON.stringify(result));
  passed++; console.log("PASS " + label);
}
const send = (kind) => "testApp.send({kind:" + JSON.stringify(kind) + "})";
try {
  await browser.call("Emulation.setDeviceMetricsOverride", { width:1000,height:700,deviceScaleFactor:1,mobile:false });
  await browser.go("/fixture");
  await browser.waitFor("document.documentElement.dataset.perdeDailyReady === 'true' && document.documentElement.dataset.perdeState === 'unlocked'");
  await check("default-off page is interactive and original text is untouched",
    "document.body.inert === false && document.querySelector('#known span').textContent === 'AA' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase === 'off'");
  await browser.evaluate("window.originalText=document.body.textContent; testApp.apply('shared')");
  await check("all fields masked; nested row wrappers remain visible; geometric avatar recognized", `(() => {
    const css=(s)=>getComputedStyle(document.querySelector(s));
    const state=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    return state.phase==='ready' && state.rows===2 && css('#known').visibility==='visible' &&
      css('#known .detail').visibility==='visible' && css('#known [data-testid="cell-frame-title"]').color==='rgba(0, 0, 0, 0)' &&
      css('#known [data-testid="cell-frame-secondary"]').color==='rgba(0, 0, 0, 0)' &&
      css('#known .avatar span').visibility==='hidden' && css('#fallback img').opacity==='0' &&
      document.body.textContent===originalText && document.body.inert===false;
  })()`);
  console.log("SCREENSHOT " + await browser.screenshot("daily-shared"));
  await browser.evaluate("testApp.apply('custom',{names:true,avatars:false,previews:false,headerNames:false,headerAvatars:false,messageText:false,media:false,composer:false,search:false,infoPanels:false})");
  await check("custom fields can be enabled independently without changing text",
    "getComputedStyle(document.querySelector('#fallback img')).opacity==='1' && getComputedStyle(document.querySelector('#known [data-testid=cell-frame-secondary]')).color!=='rgba(0, 0, 0, 0)' && getComputedStyle(document.querySelector('#known [data-testid=cell-frame-title]')).color==='rgba(0, 0, 0, 0)' && document.body.textContent===originalText");
  await browser.evaluate("testApp.apply('shared')");
  await browser.evaluate("const titleCopy=document.querySelector('#known [data-testid=cell-frame-title]').cloneNode(true);titleCopy.id='ambiguous';document.querySelector('#known').append(titleCopy)");
  await check("ambiguous nested chats cannot be marked ready",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial' && getComputedStyle(document.querySelector('#known')).visibility==='hidden'");
  await browser.evaluate("document.getElementById('ambiguous').remove();testApp.send({kind:'GET_DAILY_DOCUMENT'})");
  await check("new unknown rows are hidden synchronously before observer processing", `(() => {
    const row=document.createElement('div'); row.id='unknown';row.setAttribute('role','row');row.textContent='Unknown layout private text';document.querySelector('#pane-side').append(row);
    return getComputedStyle(row).visibility==='hidden';
  })()`);
  await browser.waitFor("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial'");
  await check("unknown row reports partial without revealing its contents",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.blockedRows===1 && getComputedStyle(document.querySelector('#unknown')).visibility==='hidden'");
  await browser.evaluate("document.getElementById('unknown').remove(); document.getElementById('known').setAttribute('title','Private row tooltip')");
  await check("row-wide tooltips cause the entire row to be hidden",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial' && getComputedStyle(document.getElementById('known')).pointerEvents==='none'");
  await browser.evaluate("document.getElementById('known').removeAttribute('title'); testApp.send({kind:'GET_DAILY_DOCUMENT'})");
  await browser.evaluate("window.savedPane=document.getElementById('pane-side').cloneNode(true); document.getElementById('pane-side').replaceWith(Object.assign(document.createElement('div'),{id:'pane-side',textContent:'Unknown replacement'}))");
  await browser.waitFor("document.body.inert===true && document.documentElement.dataset.perdeDailyBlocked==='true'");
  await check("incompatible list replacement activates opaque curtain and blocks interaction",
    "getComputedStyle(document.documentElement,'::before').backgroundColor==='rgb(24, 50, 45)' && testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='blocked'");
  await browser.evaluate("document.getElementById('pane-side').replaceWith(savedPane)");
  await browser.waitFor("document.documentElement.dataset.perdeDailyBlocked==='false' && document.body.inert===false");
  await check("recognized list replacement resumes masks",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='ready' && getComputedStyle(document.querySelector('#fallback img')).opacity==='0'");
  await browser.evaluate("document.querySelector('#known .detail').innerHTML='<div data-testid=cell-frame-title>Recycled Name</div><div data-testid=cell-frame-secondary>New private preview</div>'");
  await check("virtualized row reuse keeps replacement text masked",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='ready' && getComputedStyle(document.querySelector('#known [data-testid=cell-frame-title]')).color==='rgba(0, 0, 0, 0)' && getComputedStyle(document.querySelector('#known [data-testid=cell-frame-secondary]')).color==='rgba(0, 0, 0, 0)'");
  await browser.evaluate("testApp.changeStorage({profile:'bad'});document.getElementById('known').classList.add('rerender')");
  await browser.waitFor("document.body.inert===true");
  await check("corrupt settings remain closed despite subsequent DOM mutations",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='pending' && document.documentElement.dataset.perdeDailyReady==='false'");
  await browser.evaluate("testApp.apply('off')");
  await browser.waitFor("document.body.inert===false");
  await check("explicit off recovers and removes owned masks",
    "document.querySelector('[data-perde-daily-mask]')===null && document.querySelector('[data-perde-daily-row]')===null");
  await browser.evaluate("testApp.apply('shared')");
  await check("delayed old profile cannot reveal content",
    "testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:{...testApp.daily,profile:'off',revision:0}}).dailyDocument.phase==='ready' && document.documentElement.dataset.perdeDailyNames==='true'");
  await browser.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("full presentation lock overrides daily masks",
    "document.body.inert===true && getComputedStyle(document.getElementById('perde-protection-root')).display==='flex' && document.documentElement.dataset.perdeState==='locked'");
  await browser.evaluate(`(() => {
    const metadata=testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument;
    testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:3},
      approvedMessage:{id:'synthetic-message',text:'Only this approved sample',targetTabId:1,documentToken:metadata.documentToken,expiresAt:Date.now()+60000}});
    testApp.apply('off');testApp.apply('shared');
  })()`);
  await check("daily changes neither unlock nor remove an approved presentation",
    "testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument.approvedMessageId==='synthetic-message' && document.body.inert===true && document.documentElement.dataset.perdeState==='locked'");
  await browser.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:4}})");
  await check("explicit full unlock resumes the selected daily profile",
    "document.body.inert===false && testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument.approvedMessageId===null && document.documentElement.dataset.perdeDailyNames==='true'");

  await browser.call("Emulation.setDeviceMetricsOverride", { width:360,height:1000,deviceScaleFactor:1,mobile:false });
  await browser.go("/popup/popup.html");
  await browser.waitFor("document.getElementById('dailyProfile').disabled===false && document.getElementById('statusBadge').textContent==='Koruma kapalı'");
  await browser.evaluate("document.getElementById('dailyProfile').value='shared';document.getElementById('dailyProfile').dispatchEvent(new Event('change'))");
  await browser.waitFor("document.getElementById('dailyNames').checked && !document.getElementById('checkDaily').disabled");
  await check("popup enables a common profile and labels its limited scope",
    "document.getElementById('statusBadge').textContent==='Günlük gizlilik' && !document.querySelector('option[value=intensive]').disabled && document.getElementById('dailyStatus').textContent.includes('1/1')");
  await browser.evaluate("document.getElementById('dailyAvatars').click()");
  await browser.waitFor("document.getElementById('dailyProfile').value==='custom' && !document.getElementById('checkDaily').disabled");
  await check("individual popup toggle selects custom and saves only chosen fields",
    "testApp.daily.masks.avatars===false && testApp.daily.masks.names===true && testApp.daily.masks.previews===true");
  await check("popup fits the narrow viewport without horizontal scrolling", "document.documentElement.scrollWidth<=innerWidth");
  console.log("SCREENSHOT " + await browser.screenshot("daily-popup"));
  await browser.evaluate("testApp.unavailable=true;document.getElementById('checkDaily').click()");
  await browser.waitFor("!document.getElementById('checkDaily').disabled");
  await check("missing tab acknowledgement produces a visible warning",
    "document.getElementById('statusBadge').textContent==='Günlük koruma doğrulanamadı' && document.getElementById('dailyStatus').textContent.includes('yenileyin')");
  await browser.evaluate("testApp.fail=true;document.getElementById('checkDaily').click()");
  await browser.waitFor("!document.getElementById('checkDaily').disabled");
  await check("worker read failure keeps the explicit recovery control usable",
    "document.getElementById('dailyStatus').textContent.includes('doğrulanamadı') && !document.getElementById('disableDaily').disabled");
  await browser.evaluate("testApp.fail=false;testApp.unavailable=false;document.getElementById('disableDaily').click()");
  await browser.waitFor("document.getElementById('dailyProfile').value==='off' && !document.getElementById('checkDaily').disabled");
  await check("recovery disables daily profile without changing the full lock",
    "testApp.daily.profile==='off' && testApp.state.mode==='unlocked' && document.getElementById('statusBadge').textContent==='Koruma kapalı'");
  assert.deepEqual(browser.errors, []);
  console.log("Browser smoke: " + passed + " checks passed. Artifacts: " + browser.output);
} finally { await browser.close(); }
