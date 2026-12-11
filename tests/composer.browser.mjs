import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const preload = JSON.parse(source.match(/^const preload = (".*");$/m)[1]);
const footer = '<footer id="draftFooter"><div id="reply"><b>Sentetik alıntı</b></div><div id="inputWrapper"><div id="draft" role="textbox" contenteditable="true" data-testid="conversation-compose-box-input">Sentetik taslak 🟢<span> zengin metin</span></div><span id="placeholder">Mesaj yazın</span></div><button id="send" aria-label="Gönder"><span data-icon="wds-ic-send-filled">Gönder</span></button><div id="linkPreview">Sentetik bağlantı önizlemesi</div></footer>';
const fixture = JSON.parse(source.match(/^const fixture = (".*");$/m)[1])
  .replace("</section>", footer + "</section>")
  .replace("</style>", "footer{display:flex;flex-wrap:wrap;gap:10px;padding:14px;min-height:60px;margin-top:30px}#reply,#linkPreview{width:100%}#inputWrapper{flex:1;min-width:220px}#draft{min-height:40px;border:1px solid #888;padding:10px}#send{width:48px;min-height:44px}</style>");
const masks = { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: true, search: false, infoPanels: false };
let b = await browserHarness(fixture, preload), passed = 0;
async function check(name, expression) {
  assert.equal(await b.evaluate(expression), true, name); passed++; console.log("PASS " + name);
}
const settle = () => b.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
const apply = (choices = masks) => b.evaluate("testApp.apply('custom'," + JSON.stringify(choices) + ")");
async function init() {
  await b.evaluate(`window.q=s=>document.querySelector(s);
    window.hidden=s=>getComputedStyle(q(s)).visibility==='hidden'||getComputedStyle(q(s)).opacity==='0';
    window.doc=()=>testApp.send({kind:'GET_DAILY_DOCUMENT'}).dailyDocument;
    window.cleanFooter=q('#draftFooter').outerHTML;window.sent=0;
    window.wire=()=>{q('#send').onclick=()=>{sent++;const p=document.createElement('p');p.className='message-out';p.innerHTML='<span class="selectable-text"></span>';p.firstChild.textContent=q('#draft').textContent;q('#baseMessages').append(p);q('#draft').textContent='';};
      q('#draft').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();q('#send').click()}};
    };wire();`);
}
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1100, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
  await check("draft is visible by default", "!hidden('#draft') && doc().composerPhase==='off'");
  await apply();
  await check("draft-only mask hides text, emoji, reply and preview without hiding chat messages",
    "doc().composerPhase==='ready' && hidden('#draft') && hidden('#draft span') && hidden('#reply') && hidden('#linkPreview') && !hidden('#baseMessages .selectable-text')");
  await check("native send remains visible and editor remains interactive", "!hidden('#send') && getComputedStyle(q('#draft')).pointerEvents==='auto' && !document.body.inert");
  const editorPoint = await b.evaluate("(()=>{const r=q('#draft').getBoundingClientRect();return {x:r.left+20,y:r.top+20}})()");
  for (const type of ["mousePressed", "mouseReleased"]) await b.call("Input.dispatchMouseEvent", { type, ...editorPoint, button: "left", clickCount: 1 });
  await check("real pointer click focuses the masked editor", "document.activeElement===q('#draft') && hidden('#draft')");
  await b.evaluate("const range=document.createRange();range.selectNodeContents(q('#draft'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range)");
  await b.call("Input.insertText", { text: "Sentetik yazma denemesi 🟢" });
  await check("keyboard input replaces selected text while remaining invisible", "q('#draft').textContent==='Sentetik yazma denemesi 🟢' && hidden('#draft') && document.activeElement===q('#draft')");
  await b.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  await b.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
  await check("native editing still deletes the last grapheme", "q('#draft').textContent.replaceAll(String.fromCharCode(160),' ')==='Sentetik yazma denemesi ' && hidden('#draft')");
  await b.evaluate(`document.execCommand('insertHTML',false,'<b id="pasted">Sentetik yapıştırma</b><img id="draftEmoji" alt="emoji" width="24" height="24">')`);
  await check("rich pasted content cannot escape the editor opacity", "q('#pasted')!==null && hidden('#pasted') && hidden('#draftEmoji') && hidden('#draft')");
  await check("status checks preserve caret, focus and text", "(()=>{const before=q('#draft').innerHTML;doc();return document.activeElement===q('#draft') && before===q('#draft').innerHTML})()");
  console.log("SCREENSHOT " + await b.screenshot("composer-mask"));
  const sendPoint = await b.evaluate("(()=>{const r=q('#send').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
  for (const type of ["mousePressed", "mouseReleased"]) await b.call("Input.dispatchMouseEvent", { type, ...sendPoint, button: "left", clickCount: 1 });
  await check("clicking the native send delivers once and clears the masked draft", "sent===1 && q('#draft').textContent==='' && hidden('#draft') && q('#baseMessages').lastChild.textContent.includes('Sentetik yapıştırma')");
  await b.evaluate("q('#draft').focus()");
  await b.call("Input.insertText", { text: "Enter denemesi" });
  await b.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await b.call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await check("Enter still invokes the page's own sending behavior", "sent===2 && q('#draft').textContent==='' && hidden('#draft')");
  await b.evaluate("q('#send').removeAttribute('aria-label');q('#send span').dataset.icon='ptt'");
  await settle();
  await check("empty composer with a microphone is verified without exposing other controls", "doc().composerPhase==='ready' && hidden('#send') && hidden('#draft')");
  await b.evaluate("q('#send').setAttribute('aria-label','Gönder');q('#send span').dataset.icon='send'");
  await settle();
  await check("send appears again as the native control changes", "doc().composerPhase==='ready' && !hidden('#send')");
  await check("freshly restored draft is concealed before observer classification",
    "q('#draftFooter').outerHTML=cleanFooter;hidden('#draft') && hidden('#reply')");
  await settle();
  await check("conversation switch reclassifies the new composer automatically", "q('#draft').dataset.perdeComposer==='editor' && hidden('#draft') && !document.body.inert");
  await apply({ ...masks, names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: true, media: true });
  await b.evaluate(`window.scans={header:0,messages:0,media:0,composer:0};
    for(const [key,module] of Object.entries({header:perdeDailyHeader,messages:perdeDailyMessages,media:perdeDailyMedia,composer:perdeDailyComposer})){
      const original=module.evaluate;module.evaluate=(...args)=>{scans[key]++;return original(...args)};
    }
    for(let i=0;i<100;i++)q('#draft').textContent='Sentetik '+i;`);
  await settle();
  await check("typing burst does not rescan the header, history or composer", "Object.values(scans).every(n=>n===0) && hidden('#draft')");
  await check("combined masks protect messages, header and draft independently", "doc().composerPhase==='ready' && hidden('#baseMessages .selectable-text') && hidden('#headerIdentity') && hidden('#draft')");
  await apply();
  await check("disabling other masks leaves the draft protected", "doc().messagePhase==='off' && doc().mediaPhase==='off' && hidden('#draft') && !hidden('#baseMessages .selectable-text')");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'locked',revision:2}})");
  await check("full curtain overrides composer interactions and send button", "document.body.inert && getComputedStyle(q('#send')).opacity==='0' && getComputedStyle(q('#draft')).pointerEvents==='none'");
  await b.evaluate("testApp.send({kind:'APPLY_STATE',state:{...testApp.state,mode:'unlocked',revision:3}})");
  await check("unlock restores the chosen draft mask", "hidden('#draft') && !hidden('#send') && !document.body.inert");
  await b.evaluate("q('#send').title='Sentetik özel taslak'");
  await check("unknown native send tooltip is hidden and reported partial", "doc().composerPhase==='partial' && hidden('#send') && hidden('#draft')");
  await b.evaluate("q('#draftFooter').outerHTML=cleanFooter;q('#inputWrapper').title='Sentetik özel taslak'");
  await check("editor ancestor tooltip blocks the interactive area", "doc().composerPhase==='blocked' && hidden('#draft') && getComputedStyle(q('#draft')).pointerEvents==='none'");
  await b.evaluate("q('#draftFooter').outerHTML=cleanFooter;q('#draft').removeAttribute('contenteditable')");
  await check("lost editor selector stays hidden and cannot claim verification", "doc().composerPhase==='blocked' && hidden('#draft')");
  await b.evaluate("q('#draftFooter').outerHTML=cleanFooter;q('#draftFooter').append(q('#draft').cloneNode(true))");
  await check("ambiguous editors stay hidden and blocked", "doc().composerPhase==='blocked' && hidden('#draft')");
  await b.evaluate("q('#draftFooter').remove()");
  await check("missing footer closes the page until the structure is recognized", "doc().composerPhase==='pending' && document.body.inert");
  await b.evaluate("q('#main').insertAdjacentHTML('beforeend',cleanFooter)");
  await settle();
  await check("recreated footer recovers without disabling privacy", "doc().composerPhase==='ready' && hidden('#draft') && !document.body.inert");
  await b.evaluate("window.cleanMain=q('#main').outerHTML;q('#main').remove();const welcome=document.createElement('div');welcome.id='welcome';welcome.style.cssText='width:200px;height:50px';welcome.innerHTML='<span data-icon=\"intro-md-beta-logo-light\">WhatsApp</span>';document.body.append(welcome)");
  await check("known welcome page is absent, never falsely reported as verified", "doc().composerPhase==='absent' && !document.body.inert");
  await b.evaluate("q('#welcome').remove();document.body.insertAdjacentHTML('beforeend',cleanMain)");
  await settle();
  await check("opening a chat from welcome restores masking", "doc().composerPhase==='ready' && hidden('#draft')");
  await b.evaluate("testApp.apply('shared')");
  await check("shared preset leaves composer off", "doc().composerPhase==='off' && !hidden('#draft')");
  await b.evaluate("testApp.apply('custom')");
  await check("custom choice survives the preset switch", "doc().composerPhase==='ready' && hidden('#draft')");
  await b.evaluate("testApp.apply('off')");
  await check("off restores draft, previews and native styling without modifying text", "!hidden('#draft') && !hidden('#reply') && !q('#main [data-perde-composer]')");
  await b.go("/popup/popup.html");
  await b.waitFor("!document.querySelector('#dailyComposer').disabled");
  await b.evaluate("document.querySelector('#dailyComposer').click()");
  await b.waitFor("testApp.daily.masks.composer===true && !document.querySelector('#dailyComposer').disabled");
  await check("popup stores only an independent checkbox choice", "testApp.daily.profile==='custom' && document.querySelector('#dailyStatus').textContent.includes('Yazma alanı: 1/1')");
  await check("unfinished intensive preset remains disabled", "document.querySelector('option[value=intensive]').disabled");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
b = await browserHarness(fixture, preload.replace('profile:"off"', 'profile:"custom"').replace("composer:false", "composer:true"));
try {
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'"); await init();
  await check("saved draft preference applies to a restored draft after reload", "doc().composerPhase==='ready' && hidden('#draft') && !document.body.inert");
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
console.log("PASS " + passed + " composer browser checks");
