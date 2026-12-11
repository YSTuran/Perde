import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserHarness } from "./helpers/browser.mjs";
import { getDailyStatus } from "../dist/background/daily.js";
import { DEFAULT_DAILY, DAILY_KEY, nextDaily } from "../dist/shared/daily.js";
const source = await readFile(new URL("./daily.browser.mjs", import.meta.url), "utf8");
const b = await browserHarness(JSON.parse(source.match(/^const fixture = (".*");$/m)[1]),
  JSON.parse(source.match(/^const preload = (".*");$/m)[1]));
const off = Object.fromEntries(Object.keys(DEFAULT_DAILY.masks).map(k => [k, false]));
let settings = DEFAULT_DAILY, passed = 0;
globalThis.chrome = { storage: { local: { async get() { return { [DAILY_KEY]: settings }; } } },
  tabs: { async query() { return [{ id: 1 }]; },
    async sendMessage() { return b.evaluate("testApp.send({kind:'GET_DAILY_DOCUMENT'})"); } } };
async function apply(masks) {
  settings = nextDaily(settings, "custom", masks);
  return b.evaluate("testApp.send({kind:'APPLY_DAILY_SETTINGS',settings:" + JSON.stringify(settings) + "})");
}
function check(name, ok) { assert.equal(ok, true, name); passed++; console.log("PASS " + name); }
try {
  await b.go("/fixture"); await b.waitFor("document.documentElement.dataset.perdeDailyReady==='true'");
  await b.evaluate("window.q=s=>document.querySelector(s);window.oldRegion=q('#baseMessages').outerHTML;q('#baseMessages').remove()");
  await apply({ ...off, media: true });
  const missing = await getDailyStatus();
  check("ordinary missing media region is blocked, not a connection failure",
    missing.blockedTabs === 1 && missing.mediaBlockedTabs === 1 && missing.unavailableTabs === 0 && !missing.diagnostics.length);
  await b.evaluate("q('#main').insertAdjacentHTML('beforeend',oldRegion)");
  let mediaFailure;
  for (const [area, module, mask] of [["header", "Header", "headerNames"], ["messages", "Messages", "messageText"],
    ["media", "Media", "media"], ["composer", "Composer", "composer"], ["search", "Search", "search"], ["info", "Panels", "infoPanels"]]) {
    await b.evaluate("window.original=perdeDaily" + module + ".evaluate;perdeDaily" + module + ".evaluate=()=>{throw new Error('PRIVATE synthetic exception')}");
    const raw = await apply({ ...off, [mask]: true });
    const report = await getDailyStatus();
    check(area + " exception survives real content-to-worker validation as a fixed diagnostic",
      raw.dailyDocument.evaluationError === area && report.diagnostics[0]?.code === area &&
      report.unavailableTabs === 1 && report.verifiedTabs === 0 &&
      !JSON.stringify(report).includes("PRIVATE") && await b.evaluate("document.body.inert"));
    if (area === "media") mediaFailure = report;
    await b.evaluate("perdeDaily" + module + ".evaluate=original");
  }
  await apply(off);
  await b.evaluate("window.oldList=q('#pane-side').innerHTML;const p=q('#pane-side'),template=q('#known').cloneNode(true);p.replaceChildren();for(let r=0;r<180;r++){let n=document.createElement('div'),root=n;for(let i=0;i<12;i++){const child=document.createElement('div');n.append(child);n=child}n.append(template.cloneNode(true));p.append(root)}");
  const limited = await apply({ ...off, names: true, avatars: true, previews: true });
  const report = await getDailyStatus();
  check("actual list traversal limit is distinguished from generic errors and lost replies",
    limited.dailyDocument.evaluationError === "list-limit" && report.diagnostics[0]?.code === "list-limit" &&
    report.unavailableTabs === 1 && await b.evaluate("document.body.inert"));
  await b.evaluate("q('#pane-side').innerHTML=oldList");
  await apply({ ...off, media: true });
  const recovered = await getDailyStatus();
  check("successful retry clears diagnostics and releases the verification curtain",
    recovered.verifiedTabs === 1 && recovered.diagnostics.length === 0 && await b.evaluate("!document.body.inert"));
  await b.call("Emulation.setDeviceMetricsOverride", { width: 360, height: 850, deviceScaleFactor: 1, mobile: false });
  await b.go("/popup/popup.html"); await b.waitFor("!document.querySelector('#checkDaily').disabled");
  await b.evaluate("testApp.status=()=>(" + JSON.stringify(mediaFailure) + ");document.querySelector('#checkDaily').click()");
  await b.waitFor("!document.querySelector('#checkDaily').disabled");
  check("popup shows the real evaluation cause without generic connection advice",
    await b.evaluate("document.querySelector('#dailyStatus').textContent.includes('Tanı [media]') && !document.querySelector('#dailyStatus').textContent.includes('güncel yanıt alınamadı') && document.querySelector('#dailyStatus').className.includes('warning')"));
  await b.evaluate("document.querySelector('#dailyStatus').scrollIntoView({block:'center'})");
  console.log("SCREENSHOT " + await b.screenshot("daily-diagnostic"));
  await b.evaluate("testApp.status=()=>(" + JSON.stringify(recovered) + ");document.querySelector('#checkDaily').click()");
  await b.waitFor("!document.querySelector('#checkDaily').disabled");
  check("popup removes stale diagnostics after a successful retry",
    await b.evaluate("!document.querySelector('#dailyStatus').textContent.includes('Tanı [')"));
  assert.deepEqual(b.errors, []);
} finally { await b.close(); }
console.log("PASS " + passed + " daily diagnostic browser checks");
