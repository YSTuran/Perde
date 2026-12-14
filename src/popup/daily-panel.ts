import { DEFAULT_DAILY, MASK_KEYS, dailyActive, dailyMasks } from "../shared/daily.js";
import { DAILY_DIAGNOSTICS } from "../shared/daily-diagnostics.js";
import { initDailySummary } from "./daily-summary.js";

export function initDailyPanel(onStatus: (value: DailyStatus | null) => void): void {
  const get = <T extends HTMLElement>(id: string): T => {
    const node = document.getElementById(id);
    if (!node) throw new Error("Missing daily control: " + id);
    return node as T;
  };
  const profile = get<HTMLSelectElement>("dailyProfile");
  const inputs = { names: get<HTMLInputElement>("dailyNames"),
    avatars: get<HTMLInputElement>("dailyAvatars"), previews: get<HTMLInputElement>("dailyPreviews"),
    headerNames: get<HTMLInputElement>("dailyHeaderNames"), headerAvatars: get<HTMLInputElement>("dailyHeaderAvatars"),
    messageText: get<HTMLInputElement>("dailyMessageText"), media: get<HTMLInputElement>("dailyMedia"), composer: get<HTMLInputElement>("dailyComposer"), search: get<HTMLInputElement>("dailySearch"), infoPanels: get<HTMLInputElement>("dailyInfoPanels") };
  const status = get<HTMLParagraphElement>("dailyStatus");
  const check = get<HTMLButtonElement>("checkDaily");
  const reset = get<HTMLButtonElement>("disableDaily");
  let current: DailyStatus | null = null, busy = false;
  const renderSummary = initDailySummary();

  function render(): void {
    profile.disabled = busy;
    check.disabled = busy;
    reset.disabled = busy;
    check.textContent = busy ? "Denetleniyor…" : "Denetle";
    check.setAttribute("aria-busy", String(busy));
    const settings = current?.settings;
    if (settings) profile.value = settings.profile;
    const mask = dailyMasks(settings ?? DEFAULT_DAILY);
    for (const key of MASK_KEYS) {
      inputs[key].checked = mask[key];
      inputs[key].disabled = busy || !settings;
    }
    renderSummary(current, busy, mask);
    status.className = "integration__status";
    if (busy) { status.textContent = "Profil ve açık WhatsApp sekmeleri kontrol ediliyor…"; return; }
    if (!current) {
      status.className += " integration__status--warning";
      status.textContent = "Günlük ayarlar doğrulanamadı. Yeniden denetleyin veya profili kapatın.";
      return;
    }
    const { totalTabs, verifiedTabs, blockedTabs, unavailableTabs } = current;
    const notes: string[] = [];
    const areas: string[] = [];
    if (mask.names || mask.avatars || mask.previews)
      areas.push("Liste: " + current.listVerifiedTabs + "/" + totalTabs + " doğrulandı.");
    if (mask.headerNames || mask.headerAvatars) {
      const partial = current.headerPartialTabs ?? 0;
      areas.push(partial
        ? "Başlık: " + (current.headerVerifiedTabs + partial) + "/" + totalTabs + " sekmede seçili maskeler uygulandı."
        : "Başlık: " + current.headerVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (partial) notes.push(partial + " sekmede başlık kısmen doğrulandı; tanınmayan ek öğeler gizli tutuldu.");
      if (current.headerAbsentTabs) areas.push(current.headerAbsentTabs + " sekmede açık konuşma yok.");
      if (current.headerBlockedTabs) notes.push(current.headerBlockedTabs + " sekmede başlık tanınamadı ve gizli tutuldu.");
      const explanations: Record<HeaderIssue, string> = {
        root: "Konuşma başlığı bulunamadı.", limit: "Başlık yapısı destek sınırını aşıyor.",
        tooltip: "Başlığın araç ipucu güvenle ayrılamadı.", title: "İsim alanı tek olarak belirlenemedi.",
        avatar: "Profil fotoğrafı alanı tek olarak belirlenemedi.", layout: "İsim ve fotoğraf alanları ayrılamadı.",
        controls: "Başlıktaki diğer öğeler tanınamadı.",
      };
      for (const issue of current.headerIssues ?? []) {
        if (issue.code === "controls" && partial && !current.headerBlockedTabs) continue;
        if (Object.hasOwn(explanations, issue.code)) notes.push(explanations[issue.code] + " (" + issue.tabs + " sekme)");
      }
    }
    if ((mask.names || mask.avatars || mask.previews) && current.listVerifiedTabs < totalTabs &&
      !blockedTabs && !unavailableTabs) notes.push("Tanınmayan liste satırları gizlendi.");
    if (mask.messageText) {
      areas.push("Mesajlar: " + current.messageVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (current.messagePartialTabs) notes.push(current.messagePartialTabs + " sekmede metinler maskelendi; tanınmayan mesaj öğeleri gizli tutuldu.");
      if (current.messageBlockedTabs) notes.push(current.messageBlockedTabs + " sekmede mesaj alanı doğrulanamadı ve gizli tutuldu.");
      if (current.messageAbsentTabs) areas.push(current.messageAbsentTabs + " sekmede açık konuşma yok.");
    }
    if (mask.media) {
      areas.push("Medya: " + current.mediaVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (current.mediaPartialTabs) notes.push(current.mediaPartialTabs + " sekmede tanınmayan mesaj veya görüntüleyici öğeleri gizli tutuldu.");
      if (current.mediaBlockedTabs) notes.push(current.mediaBlockedTabs + " sekmede medya alanı doğrulanamadı ve gizli tutuldu.");
      if (current.mediaAbsentTabs) areas.push(current.mediaAbsentTabs + " sekmede açık konuşma yok.");
    }
    if (mask.composer) {
      areas.push("Yazma alanı: " + current.composerVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (current.composerPartialTabs) notes.push(current.composerPartialTabs + " sekmede taslak gizlendi; gönderme düğmesi doğrulanamadı.");
      if (current.composerBlockedTabs) notes.push(current.composerBlockedTabs + " sekmede yazma alanı tanınamadı ve gizli tutuldu.");
      if (current.composerAbsentTabs) areas.push(current.composerAbsentTabs + " sekmede açık konuşma yok.");
    }
    if (mask.search) {
      areas.push("Arama: " + current.searchVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (current.searchPartialTabs) notes.push(current.searchPartialTabs + " sekmede tanınmayan arama öğeleri gizli tutuldu; bazı kontroller kullanılamayabilir.");
      if (current.searchBlockedTabs) notes.push(current.searchBlockedTabs + " sekmede arama alanı tanınamadı ve gizli tutuldu.");
      if (current.searchAbsentTabs) areas.push(current.searchAbsentTabs + " sekmede arama alanı açık değil.");
    }
    if (mask.infoPanels) {
      areas.push("Bilgi panelleri: " + current.infoVerifiedTabs + "/" + totalTabs + " doğrulandı.");
      if (current.infoPartialTabs) notes.push(current.infoPartialTabs + " sekmede panel gizli tutuldu; bazı kapatma/geri kontrolleri doğrulanamadı.");
      if (current.infoBlockedTabs) notes.push(current.infoBlockedTabs + " sekmede bilgi paneli doğrulanamadı ve gizli tutuldu.");
      if (current.infoAbsentTabs) areas.push(current.infoAbsentTabs + " sekmede açık bilgi paneli yok.");
    }
    if (blockedTabs) notes.push(blockedTabs + " sekmede sayfa yapısı doğrulanamadı; sayfa perdeyle kapatıldı.");
    const diagnostics = (current.diagnostics ?? []).filter((d) => Object.hasOwn(DAILY_DIAGNOSTICS, d.code));
    for (const d of diagnostics) notes.push("Tanı [" + d.code + "], " + d.tabs + " sekme: " + DAILY_DIAGNOSTICS[d.code]);
    if (unavailableTabs && !diagnostics.length) notes.push(unavailableTabs + " sekmeden güncel yanıt alınamadı. WhatsApp sekmesini yenileyin.");
    if (notes.length) {
      status.className += " integration__status--warning";
      status.textContent = areas.concat(notes).join(" ") + " Gerekirse günlük profili kapatabilirsiniz.";
    } else if (!dailyActive(current.settings)) {
      status.textContent = totalTabs
        ? "Günlük maskeler kapalı; " + verifiedTabs + "/" + totalTabs + " sekme doğruladı. Sunum kilidi ayrı çalışır."
        : "Günlük maskeler kapalı. Sunum kilidi ayrı çalışır.";
    } else if (!totalTabs) {
      status.textContent = "Profil kaydedildi. Açık WhatsApp Web sekmesi bulunamadı; görünüm henüz doğrulanmadı.";
    } else {
      status.className += " integration__status--success";
      status.textContent = areas.join(" ") + (!mask.messageText ? " Mesaj metni maskesi kapalı." : "") +
        (!mask.media ? " Medya maskesi kapalı." : "") + (!mask.composer ? " Yazma alanı maskesi kapalı." : "") + (!mask.search ? " Arama maskesi kapalı." : "") + (!mask.infoPanels ? " Bilgi paneli maskesi kapalı." : "");
    }
  }

  async function request(message: RuntimeRequest): Promise<void> {
    if (busy) return;
    busy = true; render();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const reply: RuntimeReply = await Promise.race([
        chrome.runtime.sendMessage(message),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Daily timeout")), 6000); }),
      ]);
      if (!reply?.ok || !("daily" in reply)) throw new Error("Missing daily status");
      current = reply.daily;
    } catch { current = null; }
    finally {
      clearTimeout(timer); busy = false; render(); onStatus(current);
    }
  }
  profile.addEventListener("change", () => {
    void request({ kind: "SET_DAILY_SETTINGS", profile: profile.value as DailyProfile });
  });
  for (const input of Object.values(inputs)) input.addEventListener("change", () => {
    void request({ kind: "SET_DAILY_SETTINGS", profile: "custom", masks: {
      names: inputs.names.checked, avatars: inputs.avatars.checked, previews: inputs.previews.checked,
      headerNames: inputs.headerNames.checked, headerAvatars: inputs.headerAvatars.checked,
      messageText: inputs.messageText.checked, media: inputs.media.checked, composer: inputs.composer.checked, search: inputs.search.checked, infoPanels: inputs.infoPanels.checked,
    } });
  });
  reset.addEventListener("click", () => { void request({ kind: "SET_DAILY_SETTINGS", profile: "off" }); });
  check.addEventListener("click", () => { void request({ kind: "GET_DAILY_STATUS" }); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && "perde.daily.settings.v1" in changes && !busy)
      void request({ kind: "GET_DAILY_STATUS" });
  });
  void request({ kind: "GET_DAILY_STATUS" });
}
