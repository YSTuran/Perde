import { initPreferences } from "./preferences.js";
import { dailyMasks, MASK_KEYS, validDaily } from "../shared/daily.js";

const element = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const profiles = element<HTMLFieldSetElement>("profiles");
const custom = element<HTMLFieldSetElement>("custom");
const apply = element<HTMLButtonElement>("apply");
const skip = element<HTMLButtonElement>("skip");
const retry = element<HTMLButtonElement>("retry");
const feedback = element("feedback");
const radios = Array.from(profiles.querySelectorAll<HTMLInputElement>("input"));
const labels: Record<keyof DailyMasks, string> = {
  names: "Listedeki adlar", avatars: "Listedeki avatarlar", previews: "Son mesaj önizlemeleri",
  headerNames: "Sohbet başlığındaki isim", headerAvatars: "Başlıktaki avatar",
  messageText: "Mesaj metinleri", media: "Medya ve dosyalar", composer: "Yazma taslağı",
  search: "Arama metni ve sonuçları", infoPanels: "Kişi ve grup bilgileri",
};
const checks = new Map<keyof DailyMasks, HTMLInputElement>();
let draft: DailySettings | undefined;

function render(): void {
  if (!draft) return;
  const masks = dailyMasks(draft);
  for (const radio of radios) radio.checked = radio.value === draft.profile;
  custom.hidden = draft.profile !== "custom";
  for (const [key, input] of checks) input.checked = draft.masks[key];
  for (const field of Array.from(document.querySelectorAll<HTMLElement>("[data-mask]"))) {
    field.classList.toggle("masked", masks[field.dataset.mask as keyof DailyMasks]);
  }
  element("count").textContent = MASK_KEYS.filter(key => masks[key]).length + " / " + MASK_KEYS.length + " alan maskeli";
}
for (const key of MASK_KEYS) {
  const label = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = key;
  checks.set(key, input);
  label.append(input, labels[key]);
  element("maskChoices").append(label);
  input.addEventListener("change", () => {
    if (draft) { draft.masks[key] = input.checked; render(); }
  });
}
for (const radio of radios) radio.addEventListener("change", () => {
  if (draft && radio.checked) { draft.profile = radio.value as DailyProfile; render(); }
});

function setEditing(enabled: boolean): void {
  profiles.disabled = custom.disabled = apply.disabled = !enabled;
}
async function load(): Promise<void> {
  retry.hidden = true;
  setEditing(false);
  feedback.textContent = "Profil ayarları okunuyor…";
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "GET_DAILY_SETTINGS" } satisfies RuntimeRequest);
    if (!reply?.ok || !("dailySettings" in reply) || !validDaily(reply.dailySettings)) throw new Error();
    draft = structuredClone(reply.dailySettings);
    render();
    setEditing(true);
    feedback.textContent = "";
  } catch {
    feedback.textContent = "Profil ayarları okunamadı. Tekrar deneyebilir veya kurulumu atlayabilirsin.";
    retry.hidden = false;
  }
}
function finish(title: string, detail: string): void {
  element("setup").hidden = true;
  element("complete").hidden = false;
  element("result").textContent = title;
  element("details").textContent = detail;
  element("result").focus();
}
async function openMenu(): Promise<void> {
  try { await chrome.action.openPopup(); }
  catch { element("menuHelp").textContent = "Chrome araç çubuğunda Uzantılar’ı açıp Perde’yi seç."; }
}

apply.addEventListener("click", async () => {
  if (!draft || apply.disabled) return;
  setEditing(false);
  skip.disabled = true;
  feedback.textContent = "Profil kaydediliyor…";
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({
      kind: "SET_DAILY_SETTINGS", profile: draft.profile, expectedRevision: draft.revision,
      ...(draft.profile === "custom" ? { masks: draft.masks } : {}),
    } satisfies RuntimeRequest);
    if (!reply?.ok || !("daily" in reply) || reply.daily.settings.profile !== draft.profile) throw new Error();
    const status = reply.daily;
    const label = profiles.querySelector("input:checked + span strong")!.textContent;
    const warning = status.unavailableTabs || status.partialTabs || status.blockedTabs;
    finish(label + " profili kaydedildi", warning
      ? "Bazı sekmelerde koruma tam doğrulanamadı. Ayrıntıları Perde menüsünden denetleyebilirsin."
      : "Profilini daha sonra Perde menüsünün Gizlilik bölümünden değiştirebilirsin.");
  } catch {
    feedback.textContent = "Kayıt doğrulanamadı. Güncel seçimleri yeniden yükleyip tekrar dene.";
    retry.hidden = false;
  } finally { skip.disabled = false; }
});
skip.addEventListener("click", () => {
  finish("Kurulum atlandı", "Profilleri istediğin zaman Yardım ve tanı bölümünden deneyebilirsin.");
  void openMenu();
});
retry.addEventListener("click", () => { void load(); });
element("openMenu").addEventListener("click", () => { void openMenu(); });
void chrome.commands.getAll().then(commands => {
  element("shortcut").textContent = commands.find(command => command.name === "lock-presentation")?.shortcut ||
    "Chrome → Uzantılar → Klavye kısayolları";
}).catch(() => { element("shortcut").textContent = "Chrome → Uzantılar → Klavye kısayolları"; });
initPreferences(async () => {
  element("complete").hidden = true;
  element("setup").hidden = false;
  await load();
});
void load();
