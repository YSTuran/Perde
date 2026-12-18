import { t } from "../locale/ui.js";
import { DEFAULT_DAILY, MASK_KEYS, dailyActive, dailyMasks } from "../shared/daily.js";
import { DAILY_DIAGNOSTICS } from "../shared/daily-diagnostics.js";
import { STRUCTURE_LABELS, validStructure } from "../shared/daily-structure.js";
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
  const structureCheck = get<HTMLButtonElement>("dailyStructureCheck");
  const structureReport = get<HTMLPreElement>("dailyStructureReport");
  structureCheck.addEventListener("click", () => {
    structureCheck.disabled = true;
    structureReport.hidden = false;
    structureReport.textContent = t("Yapı denetleniyor…");
    let timer: ReturnType<typeof setTimeout> | undefined;
    void Promise.race([
      chrome.runtime.sendMessage({ kind: "GET_DAILY_STRUCTURE" } satisfies RuntimeRequest) as Promise<RuntimeReply>,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Timeout")), 6000); }),
    ]).then((reply) => {
      if (!reply.ok || !("dailyStructures" in reply)) throw new Error("Missing report");
      structureReport.textContent = reply.dailyStructures.length ? reply.dailyStructures.map((report, index) =>
        t("WhatsApp sekmesi ") + (index + 1) + "\n" + (validStructure(report)
          ? (Object.keys(STRUCTURE_LABELS) as Array<keyof DailyStructure>).map((key) => t(STRUCTURE_LABELS[key]) + ": " + report[key]).join("\n")
          : t("Sekmeden yanıt alınamadı."))).join("\n\n") : t("Açık WhatsApp sekmesi bulunamadı.");
    }).catch(() => { structureReport.textContent = t("Rapor alınamadı. WhatsApp sekmesini yenileyip tekrar deneyin."); })
      .finally(() => { clearTimeout(timer); structureCheck.disabled = false; });
  });
  let current: DailyStatus | null = null, busy = false;
  const renderSummary = initDailySummary();

  function render(): void {
    profile.disabled = busy;
    check.disabled = busy;
    reset.disabled = busy;
    check.textContent = busy ? t("Denetleniyor…") : t("Denetle");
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
    if (busy) { status.textContent = t("Profil ve açık WhatsApp sekmeleri kontrol ediliyor…"); return; }
    if (!current) {
      status.className += " integration__status--warning";
      status.textContent = t("Günlük ayarlar doğrulanamadı. Yeniden denetleyin veya profili kapatın.");
      return;
    }
    const { totalTabs, verifiedTabs, blockedTabs, unavailableTabs } = current;
    const notes: string[] = [];
    const areas: string[] = [];
    function area(label: string, verified: number, partial = 0, absent = 0): void {
      const applicable = totalTabs - absent;
      if (!applicable) return;
      if (partial === applicable) areas.push(label + ": " + partial + t(" sekmede kısmen doğrulandı."));
      else areas.push(label + ": " + verified + "/" + applicable + t(" doğrulandı.") +
        (partial ? " " + partial + t(" sekmede kısmen doğrulandı.") : ""));
    }
    if (mask.names || mask.avatars || mask.previews)
      area(t("Liste"), current.listVerifiedTabs, current.listPartialTabs);
    if (mask.headerNames || mask.headerAvatars) {
      const partial = current.headerPartialTabs ?? 0;
      if (partial) areas.push(t("Başlık: ") + (current.headerVerifiedTabs + partial) + "/" +
        (totalTabs - current.headerAbsentTabs) + t(" sekmede seçili maskeler uygulandı."));
      else area(t("Başlık"), current.headerVerifiedTabs, 0, current.headerAbsentTabs);
      if (partial) notes.push(partial + t(" sekmede başlık kısmen doğrulandı; tanınmayan ek öğeler gizli tutuldu."));
      if (current.headerAbsentTabs) areas.push(current.headerAbsentTabs + t(" sekmede açık konuşma yok."));
      if (current.headerBlockedTabs) notes.push(current.headerBlockedTabs + t(" sekmede başlık tanınamadı ve gizli tutuldu."));
      const explanations: Record<HeaderIssue, string> = {
        root: t("Konuşma başlığı bulunamadı."), limit: t("Başlık yapısı destek sınırını aşıyor."),
        tooltip: t("Başlığın araç ipucu güvenle ayrılamadı."), title: t("İsim alanı tek olarak belirlenemedi."),
        avatar: t("Profil fotoğrafı alanı tek olarak belirlenemedi."), layout: t("İsim ve fotoğraf alanları ayrılamadı."),
        controls: t("Başlıktaki diğer öğeler tanınamadı."),
      };
      for (const issue of current.headerIssues ?? []) {
        if (issue.code === "controls" && partial && !current.headerBlockedTabs) continue;
        if (Object.hasOwn(explanations, issue.code)) notes.push(explanations[issue.code] + " (" + issue.tabs + t(" sekme)"));
      }
    }
    if (current.listPartialTabs) notes.push(t("Tanınmayan liste öğeleri gizlendi."));
    if (mask.messageText) {
      area(t("Mesajlar"), current.messageVerifiedTabs, current.messagePartialTabs, current.messageAbsentTabs);
      if (current.messagePartialTabs) notes.push(current.messagePartialTabs + t(" sekmede metinler maskelendi; tanınmayan mesaj öğeleri gizli tutuldu."));
      if (current.messageBlockedTabs) notes.push(current.messageBlockedTabs + t(" sekmede mesaj alanı doğrulanamadı ve gizli tutuldu."));
      if (current.messageAbsentTabs) areas.push(current.messageAbsentTabs + t(" sekmede açık konuşma yok."));
    }
    if (mask.media) {
      area(t("Medya"), current.mediaVerifiedTabs, current.mediaPartialTabs, current.mediaAbsentTabs);
      if (current.mediaPartialTabs) notes.push(current.hiddenItemsOnly
        ? current.mediaPartialTabs + t(" sekmede tanınmayan mesaj öğeleri medya maskesi altında tutuldu.")
        : current.mediaPartialTabs + t(" sekmede tanınmayan mesaj veya görüntüleyici öğeleri gizli tutuldu."));
      if (current.mediaBlockedTabs) notes.push(current.mediaBlockedTabs + t(" sekmede medya alanı doğrulanamadı ve gizli tutuldu."));
      if (current.mediaAbsentTabs) areas.push(current.mediaAbsentTabs + t(" sekmede açık konuşma yok."));
    }
    if (mask.composer) {
      area(t("Yazma alanı"), current.composerVerifiedTabs, current.composerPartialTabs, current.composerAbsentTabs);
      if (current.composerPartialTabs) notes.push(current.composerPartialTabs + t(" sekmede taslak gizlendi; gönderme düğmesi doğrulanamadı."));
      if (current.composerBlockedTabs) notes.push(current.composerBlockedTabs + t(" sekmede yazma alanı tanınamadı ve gizli tutuldu."));
      if (current.composerAbsentTabs) areas.push(current.composerAbsentTabs + t(" sekmede açık konuşma yok."));
    }
    if (mask.search) {
      area(t("Arama"), current.searchVerifiedTabs, current.searchPartialTabs, current.searchAbsentTabs);
      if (current.searchPartialTabs) notes.push(current.searchPartialTabs + t(" sekmede tanınmayan arama öğeleri gizli tutuldu; bazı kontroller kullanılamayabilir."));
      if (current.searchBlockedTabs) notes.push(current.searchBlockedTabs + t(" sekmede arama alanı tanınamadı ve gizli tutuldu."));
      if (current.searchAbsentTabs) areas.push(current.searchAbsentTabs + t(" sekmede arama alanı açık değil."));
    }
    if (mask.infoPanels) {
      area(t("Bilgi panelleri"), current.infoVerifiedTabs, current.infoPartialTabs, current.infoAbsentTabs);
      if (current.infoPartialTabs) notes.push(current.infoPartialTabs + t(" sekmede panel gizli tutuldu; bazı kapatma/geri kontrolleri doğrulanamadı."));
      if (current.infoBlockedTabs) notes.push(current.infoBlockedTabs + t(" sekmede bilgi paneli doğrulanamadı ve gizli tutuldu."));
      if (current.infoAbsentTabs) areas.push(current.infoAbsentTabs + t(" sekmede açık bilgi paneli yok."));
    }
    if (blockedTabs) notes.push(blockedTabs + t(" sekmede sayfa yapısı doğrulanamadı; sayfa perdeyle kapatıldı."));
    const diagnostics = (current.diagnostics ?? []).filter((d) => Object.hasOwn(DAILY_DIAGNOSTICS, d.code));
    for (const d of diagnostics) notes.push(t("Tanı [") + d.code + "], " + d.tabs + t(" sekme: ") + t(DAILY_DIAGNOSTICS[d.code]));
    if (unavailableTabs && !diagnostics.length) notes.push(unavailableTabs + t(" sekmeden güncel yanıt alınamadı. WhatsApp sekmesini yenileyin."));
    if (notes.length) {
      status.className += current.hiddenItemsOnly ? " integration__status--info" : " integration__status--warning";
      status.textContent = areas.concat(notes).join(" ");
      if (!current.hiddenItemsOnly) status.textContent += t(" Gerekirse günlük profili kapatabilirsiniz.");
    } else if (!dailyActive(current.settings)) {
      status.textContent = totalTabs
        ? t("Günlük maskeler kapalı; ") + verifiedTabs + "/" + totalTabs + t(" sekme doğruladı. Sunum kilidi ayrı çalışır.")
        : t("Günlük maskeler kapalı. Sunum kilidi ayrı çalışır.");
    } else if (!totalTabs) {
      status.textContent = t("Profil kaydedildi. Açık WhatsApp Web sekmesi bulunamadı; görünüm henüz doğrulanmadı.");
    } else {
      status.className += " integration__status--success";
      status.textContent = areas.join(" ") + (!mask.messageText ? t(" Mesaj metni maskesi kapalı.") : "") +
        (!mask.media ? t(" Medya maskesi kapalı.") : "") + (!mask.composer ? t(" Yazma alanı maskesi kapalı.") : "") + (!mask.search ? t(" Arama maskesi kapalı.") : "") + (!mask.infoPanels ? t(" Bilgi paneli maskesi kapalı.") : "");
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
