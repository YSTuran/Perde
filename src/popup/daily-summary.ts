import { dailyActive, MASK_KEYS } from "../shared/daily.js";

import { setOverview } from "./overview.js";

export function initDailySummary(): (current: DailyStatus | null, busy: boolean, mask: DailyMasks) => void {
  const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const options = get<HTMLDetailsElement>("dailyMaskOptions");
  const status = get("dailyQuickStatus");
  let previousProfile: DailyProfile | undefined;
  const scope: Record<DailyProfile, string> = {
    off: "Günlük maskeler kapalı. Sunum kilidi ayrı çalışır.",
    shared: "Liste, konuşma başlığı ve medya gizlenir.",
    intensive: "Tüm günlük maskeler açık. Sunum kilidi tüm sayfayı kapatır.",
    custom: "Seçtiğiniz alanlar gizlenir. Kutuları değiştirerek düzenleyin.",
  };
  return (current, busy, mask) => {
    const profile = current?.settings.profile;
    get("dailyScope").textContent = profile ? scope[profile] : "Profil kapsamı henüz doğrulanmadı.";
    get("dailyMaskCount").textContent = (current ? MASK_KEYS.filter(key => mask[key]).length : "—") + " / 10";
    for (const group of Array.from(options.querySelectorAll("[data-mask-group]"))) {
      const inputs = Array.from(group.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
      group.querySelector("[data-group-count]")!.textContent = (current ? inputs.filter(input => input.checked).length : "—") + " / " + inputs.length;
    }
    if (profile === "custom" && previousProfile !== "custom") options.open = true;
    if (profile) previousProfile = profile;
    status.className = "integration__status";
    if (busy) status.textContent = "Profil ve açık sekmeler denetleniyor…";
    else if (current?.hiddenItemsOnly) {
      status.className += " integration__status--info";
      status.textContent = "Maskeler uygulandı. Tanınmayan öğeler gizli tutuluyor.";
    } else if (!current || current.unavailableTabs || current.blockedTabs || current.partialTabs) {
      status.className += " integration__status--warning";
      status.textContent = !current ? "Günlük ayarlar okunamadı. Yeniden denetleyin." :
        current.unavailableTabs ? current.unavailableTabs + " sekmeden güncel yanıt alınamadı. Ayrıntıları kontrol edin." :
        current.blockedTabs ? current.blockedTabs + " sekmede doğrulama perdesi açık. Ayrıntıları kontrol edin." :
        current.partialTabs + " sekmede koruma kısmi. Ayrıntıları kontrol edin.";
    } else if (!dailyActive(current.settings)) status.textContent = "Günlük maskeler kapalı.";
    else if (!current.totalTabs) status.textContent = "Profil kaydedildi. Açık WhatsApp Web sekmesi yok.";
    else {
      status.className += " integration__status--success";
      status.textContent = current.verifiedTabs + "/" + current.totalTabs + " sekmeden güncel doğrulama alındı.";
    }
    const label = busy ? "Denetleniyor…" : current ? get<HTMLSelectElement>("dailyProfile").selectedOptions[0]!.text : "Durum okunamadı";
    const tone = status.classList.contains("integration__status--warning") ? "warning"
      : status.classList.contains("integration__status--success") ? "active" : current?.hiddenItemsOnly && !busy ? "info" : "off";
    setOverview("daily", label, status.textContent ?? "", tone);
  };
}
