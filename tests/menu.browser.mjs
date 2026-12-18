import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const base = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const extras = () => {
  const app = window.testApp, original = chrome.runtime.sendMessage;
  chrome.i18n = { getUILanguage: () => localStorage.getItem("testUiLocale") ?? "tr-TR" };
  const join = { joinedTabs:0, outsideTabs:0, unverifiedTabs:0, unavailableTabs:0, unknownTabs:0, pendingTabs:0, failedTabs:0 };
  app.platforms = Object.fromEntries(["meet","zoom","teams"].map(p => [p, { enabled:false,lockOnJoin:false,
    permissionGranted:false,scriptsRegistered:false,reloadRequired:false,joinDetection:{...join},
    openMeetTabs:0,openZoomTabs:0,openTeamsTabs:0,readyMeetTabs:0,readyZoomTabs:0,readyTeamsTabs:0 }]));
  app.presentation = { phase:"empty",captureBusy:false,unverified:false };
  app.verification = {totalTabs:1,verifiedTabs:1,unverifiedTabs:0};
  chrome.permissions = { async request(value) { app.requests.push({kind:"PERMISSION",...value});return true; }, async remove(){return true;} };
  chrome.runtime.sendMessage = async message => {
    if (message.kind === "GET_CHAT_AVAILABILITY") return { ok: true, chatAvailable:
      app.state.mode === "unlocked" && app.presentation.phase === "empty" && !app.presentation.captureBusy };
    if (message.kind === "OPEN_NUMBER_CHAT") {
      app.requests.push(structuredClone(message));
      return { ok: true, chatOpened: true };
    }
    if (message.kind === "ENABLE_PIN") app.pin = message.pin;
    if (message.kind === "RECOVER_PIN") delete app.pin;
    if (["GET_PIN_STATUS", "ENABLE_PIN", "RECOVER_PIN"].includes(message.kind)) return { ok: true, pinEnabled: !!app.pin };
    if (message.kind === "SET_PROTECTION_MODE" && message.mode === "unlocked" && app.pin && message.pin !== app.pin)
      return { ok: false, pinRequired: true, error: "PIN yanlış." };
    const match = /^(GET|SET)_(MEET|ZOOM|TEAMS)_(INTEGRATION|JOIN_LOCK|DIAGNOSTICS)$/.exec(message.kind);
    if(match) {
      app.requests.push(structuredClone(message));
      const key=match[2].toLowerCase(), status=app.platforms[key];
      if(app.platformFailure===key) throw new Error("Synthetic platform timeout");
      if(match[3]==="DIAGNOSTICS")return {ok:true,diagnostics:{records:[]}};
      if(match[1]==="SET") {
        if(match[3]==="JOIN_LOCK") status.lockOnJoin=message.enabled;
        else Object.assign(status,{enabled:message.enabled,permissionGranted:message.enabled,scriptsRegistered:message.enabled});
      }
      return {ok:true,[key]:structuredClone(status)};
    }
    if(message.kind.startsWith("CLEAR_")&&message.kind.endsWith("_DIAGNOSTICS")){
      app.requests.push(message);return {ok:true,diagnostics:{records:[]}};
    }
    if(["GET_STATE","SET_PROTECTION_MODE","GET_PRESENTATION_TARGETS","GET_PRESENTATION_STATUS",
      "PREVIEW_PRESENTATION","APPROVE_PRESENTATION","CLEAR_PRESENTATION"].includes(message.kind)) {
      app.requests.push(structuredClone(message));
      if(message.kind==="SET_PROTECTION_MODE")app.state={...app.state,mode:message.mode,revision:app.state.revision+1};
      if (message.kind === "GET_STATE" && app.delayNextState) {
        app.delayNextState = false;
        const snapshot = structuredClone(app.state);
        await new Promise(resolve => { app.releaseState = resolve; });
        return { ok: true, state: snapshot, presentation: { ...app.presentation } };
      }
      if(["GET_STATE","SET_PROTECTION_MODE"].includes(message.kind))return {ok:true,state:structuredClone(app.state),presentation:{...app.presentation},verification:{...app.verification}};
      if(message.kind==="GET_PRESENTATION_TARGETS")return {ok:true,targets:[{tabId:1,documentToken:"synthetic-document",active:true}]};
      if(message.kind==="PREVIEW_PRESENTATION")app.presentation={phase:"preview",captureBusy:false,previewId:"synthetic-ticket"};
      if(message.kind==="APPROVE_PRESENTATION") {app.presentation={phase:"showing",captureBusy:false,expiresAt:Date.now()+300000};app.state.mode="locked";}
      if(message.kind==="CLEAR_PRESENTATION")app.presentation={phase:"empty",captureBusy:false,unverified:false};
      return {ok:true,presentation:{...app.presentation}};
    }
    return original(message);
  };
};
const b = await browserHarness("", base+"\n("+extras.toString()+")();");
let passed=0;
async function check(name, expr) {
  const ok=await b.evaluate(expr);
  if(!ok){console.log(await b.evaluate("JSON.stringify({height:innerHeight,doc:document.documentElement.scrollHeight,content:[q('#menuContent').clientHeight,q('#menuContent').scrollHeight],lock:q('#lockButton').getBoundingClientRect().toJSON(),tabs:q('#menuTabs').getBoundingClientRect().toJSON(),footer:q('.menu-footer').getBoundingClientRect().toJSON()})"));console.log("SCREENSHOT "+await b.screenshot("menu-failure"));}
  assert.equal(ok,true,name);passed++;console.log("PASS "+name);
}
const settle=()=>b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
async function click(selector) {
  await b.evaluate("document.querySelector("+JSON.stringify(selector)+").scrollIntoView({block:'nearest'})");
  const r=await b.evaluate("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await b.call("Input.dispatchMouseEvent",{type:"mousePressed",...r,button:"left",clickCount:1});
  await b.call("Input.dispatchMouseEvent",{type:"mouseReleased",...r,button:"left",clickCount:1});
  await settle();
}
async function select(profile) {
  await b.evaluate("q('#dailyProfile').value="+JSON.stringify(profile)+";q('#dailyProfile').dispatchEvent(new Event('change'))");
  await b.waitFor("!q('#checkDaily').disabled && testApp.daily.profile==="+JSON.stringify(profile));await settle();
}
try {
  await b.call("Emulation.setDeviceMetricsOverride",{width:520,height:600,deviceScaleFactor:1,mobile:false});
  await b.go("/popup/popup.html");
  await b.evaluate("window.q=s=>document.querySelector(s);window.visible=s=>{const n=q(s),r=n.getBoundingClientRect();return !n.closest('[hidden]')&&r.width>0&&r.height>0};window.writes=()=>testApp.requests.filter(r=>r.kind.startsWith('SET_')||r.kind==='APPROVE_PRESENTATION').length;");
  await b.waitFor("!q('#dailyProfile').disabled && !q('#meetToggle').disabled && !q('#zoomToggle').disabled && !q('#teamsToggle').disabled");
  await check("default opens only privacy with no full-page or primary-content scroll", "visible('#privacyPanel')&&!visible('#presentationPanel')&&!visible('#meetingsPanel')&&q('#privacyTab').getAttribute('aria-selected')==='true'&&document.documentElement.scrollHeight<=innerHeight&&q('#menuContent').scrollHeight<=q('#menuContent').clientHeight+1");
  await check("initial navigation and summaries never alter settings", "writes()===0&&q('#dailyMaskCount').textContent==='0 / 10'&&q('#menuNotice').hidden");
  console.log("SCREENSHOT "+await b.screenshot("menu-default"));
  await b.evaluate("q('#privacyTab').focus()");
  await b.call("Input.dispatchKeyEvent",{type:"keyDown",key:"ArrowRight",code:"ArrowRight"});
  await check("arrow key activates the next panel and moves keyboard focus", "document.activeElement===q('#presentationTab')&&visible('#presentationPanel')&&!visible('#privacyPanel')");
  await b.call("Input.dispatchKeyEvent",{type:"keyDown",key:"End",code:"End"});
  await check("End activates the overview with a single keyboard tab stop", "document.activeElement===q('#overviewTab')&&visible('#overviewPanel')&&[...q('#menuTabs').children].filter(n=>n.tabIndex===0).length===1");
  await check("all five states fit on one screen at the default size", "['daily','lock','meet','zoom','teams'].every(p=>visible('#'+p+'OverviewState')&&q('#'+p+'OverviewState').textContent==='Kapalı')&&q('#menuContent').scrollHeight<=q('#menuContent').clientHeight+1");
  await check("viewing the overview requests no permissions or changes", "writes()===0&&!testApp.requests.some(r=>r.kind==='PERMISSION')");
  await click("#overviewPanel [data-reveal='dailyProfile']");
  await check("daily overview row focuses the profile without removing its tab stop", "visible('#privacyPanel')&&document.activeElement===q('#dailyProfile')&&q('#dailyProfile').tabIndex===0");
  await click("#overviewTab");
  await b.call("Input.dispatchKeyEvent",{type:"keyDown",key:"Home",code:"Home"});
  await check("Home returns to privacy without writing settings", "visible('#privacyPanel')&&writes()===0");
  await click("#openHelp");await check("help opens without exposing the other panels", "visible('#helpPanel')&&!visible('#privacyPanel')&&q('#openHelp').getAttribute('aria-expanded')==='true'");
  await click("#backFromHelp");await check("help back restores the panel and invoking control focus", "visible('#privacyPanel')&&document.activeElement===q('#openHelp')");
  await click("#chatToggle");
  await b.evaluate("q('#chatNumber').value='2025550123'");
  await click("#chatConfirm");
  await check("missing country prefix keeps the form open without navigation", "q('#chatNumber').getAttribute('aria-invalid')==='true'&&!testApp.requests.some(r=>r.kind==='OPEN_NUMBER_CHAT')");
  await b.evaluate("q('#chatNumber').value='+1 202 555 0123'");
  await click("#chatCancel");
  await check("cancel clears the number without opening a tab", "q('#chatNumberPanel').hidden&&!q('#chatNumber').value&&!testApp.requests.some(r=>r.kind==='OPEN_NUMBER_CHAT')");
  await click("#chatToggle");
  await b.evaluate("q('#chatNumber').value='+1 202 555 0123'");
  await click("#chatConfirm");
  await check("explicit confirmation sends the normalized number once and clears the input", "testApp.requests.filter(r=>r.kind==='OPEN_NUMBER_CHAT'&&r.number==='+12025550123').length===1&&q('#chatNumberPanel').hidden&&!q('#chatNumber').value");
  await select("shared");
  await check("shared shows six masks and a short scope without expanding settings", "q('#dailyMaskCount').textContent==='6 / 10'&&q('#dailyScope').textContent.includes('başlığı ve medya')&&!q('#dailyMaskOptions').open");
  await click("#overviewTab");
  await check("selected daily profile is separate from the full lock", "q('#dailyOverviewState').textContent==='Ortak alan'&&q('#lockOverviewState').textContent==='Kapalı'");
  await click("#privacyTab");
  await select("custom");
  await check("custom opens its controls and preserves the saved choices", "q('#dailyMaskOptions').open&&q('#dailyMaskCount').textContent==='3 / 10'&&q('[data-group-count]').textContent==='3 / 3'");
  await select("intensive");await check("intensive displays all masks", "q('#dailyMaskCount').textContent==='10 / 10'");
  await select("custom");await check("returning to custom restores its previous choices", "q('#dailyMaskCount').textContent==='3 / 10'");
  await click("#dailyNames");await b.waitFor("!q('#checkDaily').disabled");
  await check("a visible checkbox updates the real settings controller", "!testApp.daily.masks.names&&testApp.daily.profile==='custom'&&q('#dailyMaskCount').textContent==='2 / 10'");
  await b.evaluate("document.querySelectorAll('[data-mask-group]').forEach(n=>n.open=true);q('#menuContent').scrollTop=99999");
  await settle();
  await check("expanded masks scroll only the body, keeping lock, tabs and footer visible", "q('#menuContent').scrollHeight>q('#menuContent').clientHeight&&q('#lockButton').getBoundingClientRect().bottom<innerHeight&&q('#menuTabs').getBoundingClientRect().top>=0&&q('.menu-footer').getBoundingClientRect().bottom<=innerHeight&&document.documentElement.scrollHeight<=innerHeight");
  await click("#presentationTab");await click("#presentationDraft");
  await b.call("Input.insertText",{text:"Sentetik sunum taslağı"});
  await click("#meetingsTab");await click("#presentationTab");
  await check("tab switching preserves the local draft and sends no approval", "q('#presentationDraft').value==='Sentetik sunum taslağı'&&!testApp.requests.some(r=>r.kind==='APPROVE_PRESENTATION')");
  await click("#previewPresentation");await b.waitFor("!q('#presentationPreview').hidden");
  await click("#privacyTab");await click("#presentationTab");
  await check("tab switching preserves the preview and still requires approval", "q('#presentationPreviewText').textContent==='Sentetik sunum taslağı'&&!q('#approvePresentation').disabled&&!testApp.requests.some(r=>r.kind==='APPROVE_PRESENTATION')");
  console.log("SCREENSHOT "+await b.screenshot("menu-preview"));
  await click("#editPresentation");await b.waitFor("!q('#presentationEditor').hidden");
  await check("editing an existing preview restores its draft", "q('#presentationDraft').value==='Sentetik sunum taslağı'");
  await click("#privacyTab");await b.evaluate("testApp.unavailable=true;q('#checkDaily').click()");await b.waitFor("!q('#checkDaily').disabled");
  await click("#presentationTab");
  await check("a daily warning remains visible from another tab", "!q('#menuNotice').hidden&&q('#menuNoticeText').textContent.includes('Gizlilik')&&q('#menuNotice').getBoundingClientRect().bottom<innerHeight");
  await check("a missing daily acknowledgement appears in the overview detail", "q('#dailyOverviewState').classList.contains('status--warning')&&q('#dailyOverviewDetail').textContent.includes('güncel yanıt alınamadı')");
  await click("#inspectNotices");await check("warning link opens a full, readable report", "visible('#helpPanel')&&q('#currentWarnings').open&&q('#menuNoticeList').textContent.includes('güncel yanıt alınamadı')");
  await click("#menuNoticeList [data-reveal='dailyReport']");
  await check("report drilldown opens the correct details", "q('#dailyReport').open&&visible('#dailyStatus')&&q('#dailyStatus').textContent.includes('güncel yanıt alınamadı')");
  await b.evaluate("testApp.unavailable=false;q('#checkDaily').click()");await b.waitFor("!q('#checkDaily').disabled");await settle();
  await check("a successful retry removes the global warning", "q('#menuNotice').hidden&&q('#currentWarnings').hidden");
  await click("#meetingsTab");
  await check("meeting sections start compact and inactive child settings are hidden", "['meet','zoom','teams'].every(p=>!q('#'+p+'Settings').open&&q('#'+p+'Compact').textContent==='Kapalı'&&q('#'+p+'JoinOptions').hidden)");
  for(const platform of ["meet","zoom","teams"]) {
    await click("#"+platform+"Settings > summary");
    await click("#"+platform+"Toggle");await b.waitFor("!q('#"+platform+"Toggle').disabled");await settle();
    await check(platform+" activation preserves permission and integration requests", "testApp.platforms."+platform+".enabled&&!q('#"+platform+"JoinOptions').hidden&&testApp.requests.some(r=>r.kind==='PERMISSION')");
    await check(platform+" distinguishes enabled automation from open meeting tabs", "q('#"+platform+"OverviewState').textContent==='Açık'&&q('#"+platform+"OverviewDetail').textContent.includes('Açık toplantı sekmesi yok')");
    if (platform === "meet") {
      await b.evaluate("Object.assign(testApp.platforms.meet,{openMeetTabs:2,readyMeetTabs:1,reloadRequired:true});q('#refreshJoinButton').click()");
      await b.waitFor("!q('#refreshJoinButton').disabled");
      await check("an enabled integration with a missing bridge stays unverified", "q('#meetOverviewState').textContent==='Doğrulanamadı'");
      await b.evaluate("Object.assign(testApp.platforms.meet,{readyMeetTabs:2,reloadRequired:false});q('#refreshJoinButton').click()");
      await b.waitFor("!q('#refreshJoinButton').disabled");
      await check("successful bridge probes show the actual ready-tab count", "q('#meetOverviewDetail').textContent.includes('2/2 sekme hazır')");
    }
    await click("#"+platform+"JoinToggle");await b.waitFor("!q('#"+platform+"Toggle').disabled");
    await click("#"+platform+"Toggle");await b.waitFor("!q('#"+platform+"Toggle').disabled");await settle();
    await check(platform+" disabling retains its child preference", "testApp.platforms."+platform+".lockOnJoin&&q('#"+platform+"JoinToggle').checked&&q('#"+platform+"JoinToggle').disabled&&q('#"+platform+"JoinOptions').hidden");
    await click("#"+platform+"Settings > summary");
  }
  await b.evaluate("testApp.platformFailure='zoom';q('#refreshZoomButton').click()");await b.waitFor("!q('#refreshZoomButton').disabled");await click("#privacyTab");
  await check("failed integration check appears even in a closed meeting section", "q('#menuNoticeText').textContent.includes('Zoom')&&q('#zoomCompact').textContent==='Kontrol gerekli'");
  await click("#overviewTab");
  await check("one failed integration does not hide the other states", "q('#zoomOverviewState').textContent==='Durum okunamadı'&&q('#meetOverviewState').textContent==='Kapalı'&&q('#teamsOverviewState').textContent==='Kapalı'");
  await click("#overviewPanel [data-reveal='zoomSettings']");
  await check("platform row opens and focuses the corresponding disclosure", "visible('#meetingsPanel')&&q('#zoomSettings').open&&document.activeElement===q('#zoomSettings > summary')");
  await b.evaluate("delete testApp.platformFailure;q('#refreshZoomButton').click()");await b.waitFor("!q('#refreshZoomButton').disabled");await settle();
  await check("integration recovery removes its stale warning", "q('#menuNotice').hidden");
  await click("#openHelp");await click("#meetingReports > summary");
  for(const [platform,button] of [["meet","clearTimingButton"],["zoom","clearZoomTimingButton"],["teams","clearTeamsTimingButton"]]) {
    await click("#"+platform+"Diagnostics > summary");await settle();
    await click("#"+button);
    await check(platform+" diagnostics remain connected from help", "testApp.requests.some(r=>r.kind==='CLEAR_"+platform.toUpperCase()+"_DIAGNOSTICS')");
  }
  await b.evaluate("q('#teamsTimingReport').textContent='Sentetik uzun ölçüm kaydı\\n'.repeat(100);q('#menuContent').scrollTop=99999");await settle();
  await check("long diagnostic output cannot push the lock outside the viewport", "q('#lockButton').getBoundingClientRect().top>=0&&q('.menu-footer').getBoundingClientRect().bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth");
  await click("#lockButton");await b.waitFor("!q('#unlockButton').disabled");
  await click("#unlockButton");await check("first unlock click only asks for confirmation", "testApp.state.mode==='locked'&&q('#unlockButton').textContent==='Evet, kilidi aç'&&!q('#cancelUnlockButton').hidden");
  await click("#meetingsTab");await click("#cancelUnlockButton");await check("cancel remains available across tabs and keeps the lock", "testApp.state.mode==='locked'&&q('#cancelUnlockButton').hidden");
  await click("#unlockButton");await click("#unlockButton");await b.waitFor("testApp.state.mode==='unlocked'");
  await check("explicit second confirmation still unlocks", "!q('#lockButton').hidden&&q('#unlockButton').hidden");
  await click("#privacyTab");
  await b.evaluate("q('#pinSettings').parentElement.open=true;q('#pinSettings').open=true");
  await b.waitFor("!q('#pinSetup').hidden && q('#recoveryCode').value.length===39");
  await b.evaluate("q('#newPin').value='012345';q('#repeatPin').value='012346';q('#pinSetup input[type=checkbox]').checked=true;q('#pinSetup').requestSubmit()");
  await check("mismatched PIN entries leave the setting off", "!testApp.pin&&q('#pinFeedback').textContent.includes('eşleşmiyor')");
  await b.evaluate("q('#repeatPin').value=q('#newPin').value;window.savedCode=q('#recoveryCode').value;q('#pinSetup').requestSubmit()");
  await b.waitFor("q('#pinSetup').hidden && q('#recoveryCode').value==='' && !q('#pinManagement').hidden");
  await click("#lockButton");await click("#unlockButton");
  await check("PIN entry receives focus on the normal unlock confirmation", "document.activeElement===q('#unlockPin')&&!q('#unlockPinField').hidden");
  await b.evaluate("q('#unlockPin').value='111111';q('#unlockButton').click()");
  await b.waitFor("q('#feedback').textContent.includes('yanlış') && q('#unlockPin').value===''");
  await check("incorrect PIN leaves the popup locked", "testApp.state.mode==='locked'&&!q('#unlockPinField').hidden");
  await b.evaluate("q('#unlockPin').value='012345';q('#unlockPin').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))");
  await b.waitFor("testApp.state.mode==='unlocked' && q('#unlockPinField').hidden");
  await click("#lockButton");
  await b.evaluate("q('#pinRecover').parentElement.open=true;q('#savedCode').value=window.savedCode;q('#pinRecover').requestSubmit()");
  await b.waitFor("q('#pinManagement').hidden && !q('#pinSetup').hidden");
  await check("recovering the PIN does not open the curtain", "testApp.state.mode==='locked' && !testApp.pin");
  await click("#unlockButton");await click("#unlockButton");await b.waitFor("testApp.state.mode==='unlocked'");
  await b.evaluate("q('#pinSettings').parentElement.open=false");
  await b.evaluate("testApp.delayNextState=true;q('#refreshZoomButton').click()");
  await b.waitFor("typeof testApp.releaseState==='function'");
  await b.evaluate("testApp.verification={totalTabs:1,verifiedTabs:0,unverifiedTabs:1}");
  await click("#lockButton");await b.waitFor("testApp.state.mode==='locked'");
  await b.evaluate("testApp.releaseState()");
  await b.waitFor("!q('#refreshZoomButton').disabled");
  await check("an older state reply cannot replace a new lock or its missing acknowledgement", "q('#lockOverviewState').textContent==='Doğrulanamadı'&&!q('#unlockButton').hidden");
  await click("#privacyTab");await b.evaluate("q('#checkDaily').click()");await b.waitFor("!q('#checkDaily').disabled");
  await check("navigation and daily refresh do not erase failed full-curtain acknowledgement", "!q('#verification').hidden&&q('#verification').textContent.includes('yanıtsız')");
  await click("#overviewTab");
  await check("overview reports a missing curtain acknowledgement", "q('#lockOverviewState').textContent==='Doğrulanamadı'&&q('#lockOverviewDetail').textContent.includes('0/1')");
  console.log("SCREENSHOT "+await b.screenshot("menu-warning"));
  for(const [width,height] of [[25,25],[320,480],[800,600]]) {
    await b.call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});await settle();
    await check("popup keeps fixed dimensions with viewport "+width+"x"+height, "[document.documentElement,document.body].every(n=>{const r=n.getBoundingClientRect();return r.width===520&&r.height===600})&&q('.menu-footer').getBoundingClientRect().bottom<=600&&q('#menuContent').clientHeight>200");
  }
  await b.evaluate("localStorage.setItem('testUiLocale','de-DE')");
  await b.go("/popup/popup.html");
  await b.waitFor("document.documentElement.lang==='en' && !document.querySelector('#dailyProfile').disabled");
  await b.evaluate("window.q=s=>document.querySelector(s)");
  await check("English popup loads from a non-Turkish browser and translates accessible names", "q('#privacyTab').textContent==='Privacy'&&q('#menuTabs').getAttribute('aria-label')==='Perde sections'&&q('#dailyProfile').selectedOptions[0].text==='Off'");
  await click("#overviewTab");
  await check("English overview uses live status labels", "q('#lockOverviewState').textContent==='Off'&&q('#teamsOverviewDetail').textContent==='Automatic lock is off.'");
  await click("#presentationTab");
  await b.evaluate("q('#presentationDraft').value='Gizlilik';q('#presentationDraft').dispatchEvent(new Event('input'))");
  await click("#previewPresentation");
  await b.waitFor("!q('#presentationPreview').hidden");
  await check("an English preview preserves user text matching a Turkish label", "q('#presentationPreviewText').textContent==='Gizlilik'&&q('#approvePresentation').textContent==='Approve and show'");
  assert.deepEqual(b.errors,[]);
} finally { await b.close(); }
console.log("PASS "+passed+" menu browser checks");

