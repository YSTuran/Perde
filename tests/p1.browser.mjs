import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";

// Same synthetic conversations/API stub as the daily acceptance suite.
// No real WhatsApp account or content is accessed.
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1]);
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
// Test-only reference for asserting the closed shadow's rendered approved text.
const inspectShadow = "const attach=Element.prototype.attachShadow;Element.prototype.attachShadow=function(options){const root=attach.call(this,options);if(this.id==='perde-protection-root')window.testCurtain=root;return root;};";
const b = await browserHarness(fixture, preload + inspectShadow);
let passed = 0;
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name);
  passed++; console.log("PASS " + name);
}
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeState==='unlocked' && document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate("window.lock=(revision,mode='locked')=>testApp.send({kind:'APPLY_STATE',state:{...testApp.state,revision,mode}})");
  await b.evaluate("testApp.apply('shared')");
  await check("removing a recognized row role hides it before the observer runs", `(() => {
    document.getElementById('fallback').removeAttribute('role');
    return getComputedStyle(document.querySelector('#fallback img')).visibility==='hidden';
  })()`);
  await check("a lost selector reports partial and never unmasks the avatar", `(() => {
    const status=testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    return status.phase==='partial' && status.blockedRows===1 && status.rows===2 &&
      getComputedStyle(document.querySelector('#fallback img')).visibility==='hidden';
  })()`);
  await b.evaluate("document.getElementById('fallback').setAttribute('role','row')");
  await b.waitFor("testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='ready'");
  await check("entirely new content without any row selector is hidden immediately", `(() => {
    const branch=document.createElement('div'); branch.id='unclassified';branch.innerHTML='<img src="data:,">Private new chat';
    document.getElementById('pane-side').append(branch);
    return getComputedStyle(branch).visibility==='hidden';
  })()`);
  await check("new unknown content cannot produce a healthy status",
    "testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument.phase==='partial' && getComputedStyle(document.querySelector('#unclassified img')).visibility==='hidden'");
  await b.evaluate(`document.getElementById('unclassified').remove();
    const wrapper=document.createElement('div'),pane=document.getElementById('pane-side');
    wrapper.append(...pane.children);pane.append(wrapper);testApp.send({kind:'GET_DAILY_DOCUMENT'})`);
  await check("recognized rows remain visible and clickable inside virtual-list wrappers",
    "getComputedStyle(document.getElementById('known')).visibility==='visible' && getComputedStyle(document.getElementById('known')).pointerEvents==='auto'");
  await b.evaluate("testApp.apply('off')");
  await check("turning off restores unknown layouts and removes owned markers",
    "document.querySelector('[data-perde-daily-row]')===null && getComputedStyle(document.querySelector('#fallback img')).opacity==='1'");

  await b.evaluate(`window.modal=document.createElement('dialog');modal.id='private-dialog';
    modal.textContent='PRIVATE MODAL';modal.innerHTML+='<button>Private action</button>';
    document.body.append(modal);modal.showModal();`);
  await check("an existing native modal cannot bypass an acknowledged lock",
    "lock(2).applied===true && getComputedStyle(modal).opacity==='0' && getComputedStyle(modal.querySelector('button')).visibility==='hidden' && document.body.inert");
  await b.evaluate(`window.pop=document.createElement('div');pop.id='private-popover';pop.popover='manual';
    pop.textContent='PRIVATE POPOVER';document.body.append(pop);pop.showPopover();
    window.later=document.createElement('dialog');later.textContent='PRIVATE LATER MODAL';document.body.append(later);later.showModal();`);
  await check("new top-layer popovers and modals stay suppressed while locked",
    "getComputedStyle(pop).opacity==='0' && getComputedStyle(later).opacity==='0' && document.getElementById('perde-protection-root').matches(':popover-open')");
  console.log("SCREENSHOT " + await b.screenshot("p1-modal-covered"));
  await b.evaluate("lock(3,'unlocked')");
  await check("explicit unlock restores page-owned modal and popover visibility",
    "getComputedStyle(modal).opacity==='1' && getComputedStyle(pop).opacity==='1' && !document.body.inert && !document.getElementById('perde-protection-root').matches(':popover-open')");
  await b.evaluate("later.close();modal.close();pop.hidePopover();later.remove();modal.remove();pop.remove()");

  await b.evaluate(`window.media=document.createElement('div');media.id='private-fullscreen';
    media.textContent='PRIVATE FULLSCREEN';media.style.cssText='background:white;color:black;width:100%;height:100%';
    document.body.append(media);`);
  await b.call("Page.bringToFront");
  const fullscreen = await b.call("Runtime.evaluate", {
    expression: "media.requestFullscreen()", userGesture: true, awaitPromise: true, returnByValue: true,
  });
  assert.equal(fullscreen.exceptionDetails, undefined, "fullscreen test must actually enter fullscreen");
  await b.waitFor("document.fullscreenElement===media");
  await check("fullscreen content is suppressed and the curtain occupies the viewport",
    "lock(4).applied===true && getComputedStyle(media).opacity==='0' && document.getElementById('perde-protection-root').getBoundingClientRect().width===innerWidth");
  console.log("SCREENSHOT " + await b.screenshot("p1-fullscreen-covered"));
  await b.evaluate(`const metadata=testApp.send({kind:'GET_PRESENTATION_DOCUMENT'}).presentationDocument;
    window.quoteReply=testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:5},
      approvedMessage:{id:'p1-approved',text:'Only this approved sample',targetTabId:1,documentToken:metadata.documentToken,expiresAt:Date.now()+60000}})`);
  await b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await check("approved text remains rendered above fullscreen while the actual page stays suppressed",
    "quoteReply.approvedMessageId==='p1-approved' && testCurtain.querySelector('p[tabindex]').textContent==='Only this approved sample' && testCurtain.querySelector('p[tabindex]').getBoundingClientRect().height>0 && getComputedStyle(media).opacity==='0'");
  console.log("SCREENSHOT " + await b.screenshot("p1-fullscreen-approved"));
  await b.evaluate("document.exitFullscreen()");
  await b.evaluate("lock(5,'unlocked')");
  await check("exiting fullscreen and explicitly unlocking restores content",
    "getComputedStyle(media).opacity==='1' && !document.body.inert");
  await b.evaluate("media.remove();testApp.changeStorage({profile:'invalid'})");
  await b.waitFor("document.body.inert");
  await b.evaluate("const p=document.createElement('div');p.id='daily-pop';p.popover='manual';p.textContent='PRIVATE';document.body.append(p);p.showPopover()");
  await check("daily verification failure also suppresses native top-layer content",
    "getComputedStyle(document.getElementById('daily-pop')).opacity==='0' && document.getElementById('perde-protection-root').matches(':popover-open')");
  await b.evaluate("document.getElementById('daily-pop').remove();testApp.apply('off')");

  await b.evaluate(`window.restores=0;window.addEventListener('pageshow',e=>{if(e.persisted)restores++});
    window.originalSend=chrome.runtime.sendMessage;
    chrome.runtime.sendMessage=m=>m.kind==='GET_STATE'?new Promise(resolve=>{window.releaseState=resolve}):originalSend(m);`);
  const history = await b.call("Page.getNavigationHistory");
  const entryId = history.entries[history.currentIndex].id;
  await b.go("/popup/popup.html");
  await b.call("Page.navigateToHistoryEntry", { entryId });
  await b.waitFor("location.pathname==='/fixture' && document.readyState==='complete' && window.restores===1");
  await check("a real BFCache restore stays covered while the worker reply is pending",
    "document.documentElement.dataset.perdeState==='booting' && document.body.inert && getComputedStyle(document.querySelector('.bubble')).opacity==='0' && typeof releaseState==='function'");
  console.log("SCREENSHOT " + await b.screenshot("p1-history-covered"));
  await b.evaluate("lock(6);releaseState({ok:true,state:{...testApp.state,mode:'unlocked',revision:6}})");
  await check("a delayed restore reply cannot override a newer pushed lock",
    "document.documentElement.dataset.perdeState==='locked' && document.body.inert");
  await b.evaluate("lock(7,'unlocked');window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))");
  await check("pagehide covers before the browser can save an unlocked snapshot",
    "document.documentElement.dataset.perdeState==='booting' && document.body.inert && getComputedStyle(document.querySelector('.bubble')).opacity==='0'");
  await b.evaluate("chrome.runtime.sendMessage=m=>m.kind==='GET_STATE'?Promise.reject(new Error('worker unavailable')):originalSend(m);window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");
  await check("failed restoration remains covered",
    "document.documentElement.dataset.perdeState==='booting' && document.body.inert");
  await b.evaluate("chrome.runtime.sendMessage=m=>m.kind==='GET_STATE'?Promise.resolve({ok:true,state:{...testApp.state,mode:'unlocked',revision:8}}):originalSend(m);window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");
  await b.waitFor("document.documentElement.dataset.perdeState==='unlocked' && !document.body.inert");
  await check("a fresh verified state allows restoration", "getComputedStyle(document.querySelector('.bubble')).opacity==='1'");
  await b.evaluate(`window.invalidatedCalls=0;chrome.runtime.sendMessage=()=>{invalidatedCalls++;throw new Error('Extension context invalidated.');};
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));`);
  await check("invalidated runtime during pagehide leaves the cover applied and reports no uncaught error",
    "invalidatedCalls===1 && document.documentElement.dataset.perdeState==='booting' && document.body.inert && getComputedStyle(document.querySelector('.bubble')).opacity==='0'");
  await b.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");
  await check("invalidated runtime on BFCache restore keeps content covered without an uncaught error",
    "invalidatedCalls===2 && document.documentElement.dataset.perdeState==='booting' && document.body.inert");
  // Reopen a clean fixture to exercise message arrival without a modal or fullscreen.
  await b.go("/fixture");
  await b.waitFor("document.documentElement.dataset.perdeState==='unlocked' && !document.body.inert");
  for (const [index, approvedText] of ["", "Sunum denemesi"].entries()) {
    const quote = JSON.stringify(approvedText);
    await check("incoming row and preview stay covered " + (approvedText ? "with approved text" : "under the normal curtain"), `(async () => {
      const state = { ...testApp.state, mode: "locked", revision: ${index + 2} };
      const { documentToken } = testApp.send({ kind: "GET_PRESENTATION_DOCUMENT" }).presentationDocument;
      const approvedMessage = ${quote} && { id: "g06-approved", text: ${quote}, documentToken, targetTabId: 1, expiresAt: Date.now() + 60000 };
      const ack = testApp.send({ kind: "APPLY_STATE", state, ...(approvedMessage ? { approvedMessage } : {}) });
      const row = document.querySelector("#known");
      const preview = row.querySelector('[data-testid="cell-frame-secondary"] span');
      const pane = document.querySelector("#pane-side");
      pane.append(row);
      preview.textContent = "Sentetik gelen mesaj " + state.revision;
      pane.prepend(row);
      const notice = document.createElement("div");
      notice.setAttribute("role", "status");
      notice.textContent = "Deneme kişisi · " + preview.textContent;
      document.body.append(notice);
      const message = testCurtain.querySelector("p[tabindex]");
      const covered = () => ack.applied && document.body.inert && testCurtain.host.matches(":popover-open")
        && [row, preview, notice].every(node => getComputedStyle(node).visibility === "hidden")
        && message.textContent === ${quote} && (message.getBoundingClientRect().height > 0) === Boolean(${quote});
      const immediate = covered();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const afterPaint = covered();
      notice.remove();
      return immediate && afterPaint;
    })()`);
  }
  assert.deepEqual(b.errors, []);
  console.log("P1 browser: " + passed + " checks passed. Artifacts: " + b.output);
} finally { await b.close(); }
