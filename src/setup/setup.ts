import { t } from "../locale/ui.js";
import { LANGUAGE_KEY, preference, readPreference } from "../locale/language.js";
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
  names: t("Listedeki adlar"), avatars: t("Listedeki avatarlar"), previews: t("Son mesaj önizlemeleri"),
  headerNames: t("Sohbet başlığındaki isim"), headerAvatars: t("Başlıktaki avatar"),
  messageText: t("Mesaj metinleri"), media: t("Medya ve dosyalar"), composer: t("Yazma taslağı"),
  search: t("Arama metni ve sonuçları"), infoPanels: t("Kişi ve grup bilgileri"),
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
  element("count").textContent = MASK_KEYS.filter(key => masks[key]).length + " / " + MASK_KEYS.length + t(" alan maskeli");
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
  feedback.textContent = t("Profil ayarları okunuyor…");
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "GET_DAILY_SETTINGS" } satisfies RuntimeRequest);
    if (!reply?.ok || !("dailySettings" in reply) || !validDaily(reply.dailySettings)) throw new Error();
    const saved = history.state?.perdeProfileDraft;
    draft = validDaily(saved) && saved.revision === reply.dailySettings.revision ? saved : structuredClone(reply.dailySettings);
    if (saved) history.replaceState(null, "");
    render();
    setEditing(true);
    feedback.textContent = "";
  } catch {
    feedback.textContent = t("Profil ayarları okunamadı. Tekrar deneyebilir veya kurulumu atlayabilirsin.");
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
  catch { element("menuHelp").textContent = t("Chrome araç çubuğunda Uzantılar’ı açıp Perde’yi seç."); }
}

apply.addEventListener("click", async () => {
  if (!draft || apply.disabled) return;
  setEditing(false);
  skip.disabled = true;
  feedback.textContent = t("Profil kaydediliyor…");
  try {
    const reply: RuntimeReply = await chrome.runtime.sendMessage({
      kind: "SET_DAILY_SETTINGS", profile: draft.profile, expectedRevision: draft.revision,
      ...(draft.profile === "custom" ? { masks: draft.masks } : {}),
    } satisfies RuntimeRequest);
    if (!reply?.ok || !("daily" in reply) || reply.daily.settings.profile !== draft.profile) throw new Error();
    const status = reply.daily;
    const label = profiles.querySelector("input:checked + span strong")!.textContent;
    const warning = status.unavailableTabs || status.partialTabs || status.blockedTabs;
    finish(label + t(" profili kaydedildi"), warning
      ? t("Bazı sekmelerde koruma tam doğrulanamadı. Ayrıntıları Perde menüsünden denetleyebilirsin.")
      : t("Profilini daha sonra Perde menüsünün Gizlilik bölümünden değiştirebilirsin."));
  } catch {
    feedback.textContent = t("Kayıt doğrulanamadı. Güncel seçimleri yeniden yükleyip tekrar dene.");
    retry.hidden = false;
  } finally { skip.disabled = false; }
});
skip.addEventListener("click", () => {
  finish(t("Kurulum atlandı"), t("Profilleri istediğin zaman Yardım ve tanı bölümünden deneyebilirsin."));
  void openMenu();
});
retry.addEventListener("click", () => { void load(); });
element("openMenu").addEventListener("click", () => { void openMenu(); });
void chrome.commands.getAll().then(commands => {
  element("shortcut").textContent = commands.find(command => command.name === "lock-presentation")?.shortcut ||
    t("Chrome → Uzantılar → Klavye kısayolları");
}).catch(() => { element("shortcut").textContent = t("Chrome → Uzantılar → Klavye kısayolları"); });
initPreferences(async () => {
  element("complete").hidden = true;
  element("setup").hidden = false;
  await load();
});
const languageChoice = element<HTMLSelectElement>("languageChoice");
void readPreference().then(choice => { languageChoice.value = choice; languageChoice.disabled = false; });
languageChoice.addEventListener("change", async () => {
  languageChoice.disabled = true;
  try {
    await chrome.storage.local.set({ [LANGUAGE_KEY]: preference(languageChoice.value) });
    if (draft && !element("setup").hidden) history.replaceState({ perdeProfileDraft: draft }, "");
    location.reload();
  } catch {
    languageChoice.value = await readPreference();
    element("languageFeedback").textContent = t("Dil kaydedilemedi.");
    languageChoice.disabled = false;
  }
});
void load();
