import assert from "node:assert/strict";
import { DEFAULT_DAILY, MASK_KEYS, dailyMasks, nextDaily } from "../dist/shared/daily.js";
import { browserHarness } from "./helpers/browser.mjs";

// The page runs its shipped modules. Only Chrome APIs and tab replies are simulated.
const initial = nextDaily(DEFAULT_DAILY, "custom", { ...DEFAULT_DAILY.masks, media: true });
function mock(settings) {
  const fixture = window.setupTest = { settings, writes: [], menuOpens: 0 };
  const removed = [];
  fixture.grants = { permissions: ["storage", "idle"], origins: ["https://meet.google.com/*", "https://teams.live.com/*", "https://web.whatsapp.com/*"] };
  fixture.resets = 0;
  window.chrome = {
    i18n: { getUILanguage: () => "tr-TR" },
    storage: { local: {
      async get(key) { return { [key]: localStorage.getItem(key) }; },
      async set(values) { for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value); },
    } },
    permissions: {
      async getAll() { if (fixture.grantReadFailure) throw new Error("Offline"); return structuredClone(fixture.grants); },
      async remove(value) {
        fixture.grants.permissions = fixture.grants.permissions.filter(key => !value.permissions.includes(key));
        fixture.grants.origins = fixture.grants.origins.filter(key => !value.origins.includes(key));
        removed.forEach(fn => fn(value)); return true;
      },
      onAdded: { addListener() {} }, onRemoved: { addListener(fn) { removed.push(fn); } },
    },
    commands: { async getAll() { return [{ name: "lock-presentation", shortcut: "Ctrl+Shift+Y" }]; } },
    action: { async openPopup() { fixture.menuOpens++; } },
    runtime: { async sendMessage(message) {
      if (message.kind === "RESET_PREFERENCES") {
        fixture.resets++;
        fixture.settings = { ...fixture.settings, profile: "off", revision: fixture.settings.revision + 1 };
        fixture.grants = { permissions: ["storage"], origins: ["https://web.whatsapp.com/*"] };
        return { ok: true, resetUnverifiedTabs: 1 };
      }
      if (message.kind === "GET_DAILY_SETTINGS") return { ok: true, dailySettings: structuredClone(fixture.settings) };
      if (message.kind !== "SET_DAILY_SETTINGS") throw new Error("Unexpected request");
      if (message.expectedRevision !== fixture.settings.revision) return { ok: false };
      fixture.writes.push(message);
      fixture.settings = { ...fixture.settings, profile: message.profile, masks: message.masks ?? fixture.settings.masks };
      return { ok: true, daily: { settings: structuredClone(fixture.settings), partialTabs: 0, blockedTabs: 0, unavailableTabs: 0 } };
    } },
  };
}
const b = await browserHarness("", "(" + mock + ")(" + JSON.stringify(initial) + ")");
const go = async () => {
  await b.go("/setup/setup.html");
  await b.waitFor("!document.getElementById('profiles').disabled");
};
const click = selector => b.evaluate("document.querySelector(" + JSON.stringify(selector) + ").click()");
async function checkNotificationGuide(scopePhrases, settingsPath, blockedList, confirmAction) {
  const scope = await b.evaluate("document.querySelector('#notifications').innerText");
  for (const phrase of scopePhrases) assert.ok(scope.includes(phrase), phrase);
  await click("#notifications summary");
  const steps = await b.evaluate("document.querySelector('#notifications details[open] ol').innerText");
  const expected = [settingsPath, blockedList, "https://web.whatsapp.com", confirmAction];
  let position = 0;
  for (const phrase of expected) {
    const index = steps.indexOf(phrase, position);
    assert.ok(index >= 0, phrase);
    position = index + phrase.length;
  }
  await click("#notifications summary");
}
try {
  await b.call("Emulation.setDeviceMetricsOverride", { width: 1200, height: 830, deviceScaleFactor: 1, mobile: false });
  await go();
  assert.equal(await b.evaluate("document.querySelector('#profiles :checked').value"), "custom");
  assert.equal(await b.evaluate("document.querySelector('#shortcut').textContent"), "Ctrl+Shift+Y");
  await checkNotificationGuide(
    ["Sunum kilidi", "Son mesaj önizlemeleri", "Chrome ve işletim sistemi", "okunmamış mesaj sayısı", "masaüstü bildirimlerini Chrome’da kapat"],
    "Ayarlar → Gizlilik ve güvenlik → Site ayarları → Bildirimler", "Bildirim göndermesine izin verilmeyen siteler", "Ekle"
  );
  for (const profile of ["off", "shared", "intensive", "custom"]) {
    await click('input[value="' + profile + '"]');
    const visible = await b.evaluate(`Object.fromEntries([...document.querySelectorAll('[data-mask]')].map(node =>
      [node.dataset.mask, getComputedStyle(node.firstElementChild).visibility !== 'visible']))`);
    assert.deepEqual(visible, dailyMasks({ ...initial, profile }), profile);
  }
  await click("input[name=composer]");
  await click('input[value="shared"]');
  await click('input[value="custom"]');
  assert.equal(await b.evaluate("document.querySelector('input[name=composer]').checked"), true);
  assert.deepEqual(await b.evaluate("setupTest.writes"), []);
  await click("#skip");
  assert.deepEqual(await b.evaluate("[setupTest.menuOpens, setupTest.settings, setupTest.writes.length]"), [1, initial, 0]);

  await go();
  await click('input[value="shared"]');
  console.log("SCREENSHOT " + await b.screenshot("setup-shared"));
  await b.call("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 1, mobile: false });
  assert.equal(await b.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  await click("#apply");
  await b.waitFor("!document.querySelector('#complete').hidden");
  assert.deepEqual(await b.evaluate("setupTest.writes"), [{ kind: "SET_DAILY_SETTINGS", profile: "shared", expectedRevision: initial.revision }]);
  assert.deepEqual(await b.evaluate("setupTest.settings.masks"), initial.masks);

  await go();
  await b.evaluate("setupTest.settings.revision++;setupTest.settings.profile='intensive'");
  await click("#apply");
  await b.waitFor("!document.querySelector('#retry').hidden");
  assert.equal(await b.evaluate("setupTest.writes.length"), 0);
  await click("#retry");
  await b.waitFor("document.querySelector('input[value=intensive]').checked");
  await click('input[value="custom"]');
  await click('input[name="messageText"]');
  await click("#apply");
  await b.waitFor("!document.querySelector('#complete').hidden");
  assert.deepEqual(await b.evaluate("setupTest.settings.masks"), { ...initial.masks, messageText: true });
  await click("#preferencesLink");
  await b.waitFor("location.hash==='#preferences'");
  const row = key => "[data-access=" + key + "]";
  await b.waitFor("document.querySelector('[data-access=teams] small').textContent==='Kısmen verildi'");
  assert.equal(await b.evaluate("document.querySelector('#onboarding').hidden"), true);
  assert.equal(await b.evaluate("document.querySelector('[data-access=zoom] button').disabled"), true);
  assert.equal(await b.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  await click(row("meet") + " button");
  await b.waitFor("document.querySelector('[data-access=meet] small').textContent==='İzin yok'");
  assert.equal(await b.evaluate("document.querySelector('[data-access=idle] small').textContent"), "Verildi");
  await b.evaluate("setupTest.grantReadFailure=true;document.querySelector('#refreshGrants').click()");
  await b.waitFor("document.querySelector('[data-access=idle] small').textContent==='İzin okunamadı'");
  await b.evaluate("setupTest.grantReadFailure=false;document.querySelector('#refreshGrants').click()");
  await b.waitFor("!document.querySelector('[data-access=idle] button').disabled");
  await click("#startReset");
  assert.equal(await b.evaluate("document.activeElement.id"), "cancelReset");
  await click("#cancelReset");
  assert.equal(await b.evaluate("setupTest.resets"), 0);
  await click("#startReset"); await click("#confirmReset");
  await b.waitFor("document.querySelector('#preferenceFeedback').textContent.includes('1 WhatsApp') && document.querySelector('[data-access=idle] small').textContent==='İzin yok'");
  assert.equal(await b.evaluate("setupTest.resets"), 1);
  await click("#profileLink");
  await b.waitFor("!document.querySelector('#onboarding').hidden && document.querySelector('input[value=off]').checked");
  await go();
  await click('input[value=custom]'); await click('input[name=composer]');
  await b.evaluate("const s=document.querySelector('#languageChoice');s.value='en';s.dispatchEvent(new Event('change'))");
  await b.waitFor("document.documentElement.lang==='en' && !document.querySelector('#profiles').disabled");
  assert.equal(await b.evaluate("document.querySelector('#setup h1').textContent"), "Choose your privacy profile");
  await checkNotificationGuide(
    ["presentation lock", "Last message previews", "Chrome and your operating system", "unread count", "Turn off WhatsApp Web desktop notifications"],
    "Settings → Privacy and security → Site settings → Notifications", "Not allowed to send notifications", "Add"
  );
  assert.equal(await b.evaluate("document.querySelector('input[value=custom]').checked && document.querySelector('input[name=composer]').checked"), true);
  await click("#preferencesLink");
  await b.waitFor("document.querySelector('[data-access=teams] small').textContent==='Partially granted'");
  assert.equal(await b.evaluate("document.querySelector('#confirmReset').textContent"), "Confirm reset");
  await b.evaluate("const choice=document.querySelector('#languageChoice');choice.value='auto';choice.dispatchEvent(new Event('change'))");
  await b.waitFor("document.documentElement.lang==='tr' && document.querySelector('#languageChoice')?.value==='auto' && !document.querySelector('#preferences').hidden");
  assert.deepEqual(b.errors, []);
  console.log("PASS settings link, scoped revocation, partial grants, unavailable/retry, reset cancellation, confirmation and profile reload");
  console.log("PASS all four profiles, " + MASK_KEYS.length + " preview masks, shortcut, skip, save, stale settings and narrow layout");
} finally { await b.close(); }
