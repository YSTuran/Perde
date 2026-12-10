import { DEFAULT_DAILY, MASK_KEYS, dailyActive, dailyMasks } from "../shared/daily.js";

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
    messageText: get<HTMLInputElement>("dailyMessageText") };
  const status = get<HTMLParagraphElement>("dailyStatus");
  const check = get<HTMLButtonElement>("checkDaily");
  const reset = get<HTMLButtonElement>("disableDaily");
  let current: DailyStatus | null = null, busy = false;

  function render(): void {
    profile.disabled = busy;
    check.disabled = busy;
    reset.disabled = busy;
    check.textContent = busy ? "Denetleniyor…" : "Günlük durumu denetle";
    check.setAttribute("aria-busy", String(busy));
    const settings = current?.settings;
    if (settings) profile.value = settings.profile;
    const mask = dailyMasks(settings ?? DEFAULT_DAILY);
    for (const key of MASK_KEYS) {
      inputs[key].checked = mask[key];
      inputs[key].disabled = busy || !settings;
    }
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
    if (blockedTabs) notes.push(blockedTabs + " sekmede sayfa yapısı doğrulanamadı; sayfa perdeyle kapatıldı.");
    if (unavailableTabs) notes.push(unavailableTabs + " sekmeden güncel yanıt alınamadı. WhatsApp sekmesini yenileyin.");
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
      status.textContent = areas.join(" ") + (mask.messageText
        ? " Medya, yazma alanı ve arama sonuçları bu maskenin dışında." : " Mesaj metni maskesi kapalı.");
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
      messageText: inputs.messageText.checked,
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
