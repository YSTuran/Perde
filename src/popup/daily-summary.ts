import { t } from "../locale/ui.js";
import { dailyActive, MASK_KEYS } from "../shared/daily.js";

import { setOverview } from "./overview.js";

export function initDailySummary(): (current: DailyStatus | null, busy: boolean, mask: DailyMasks) => void {
  const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const options = get<HTMLDetailsElement>("dailyMaskOptions");
  const status = get("dailyQuickStatus");
  let previousProfile: DailyProfile | undefined;
  const scope: Record<DailyProfile, string> = {
    off: t("Günlük maskeler kapalı. Sunum kilidi ayrı çalışır."),
    shared: t("Liste, konuşma başlığı ve medya gizlenir."),
    intensive: t("Tüm günlük maskeler açık. Sunum kilidi tüm sayfayı kapatır."),
    custom: t("Seçtiğiniz alanlar gizlenir. Kutuları değiştirerek düzenleyin."),
  };
  return (current, busy, mask) => {
    const profile = current?.settings.profile;
    get("dailyScope").textContent = profile ? scope[profile] : t("Profil kapsamı henüz doğrulanmadı.");
    get("dailyMaskCount").textContent = (current ? MASK_KEYS.filter(key => mask[key]).length : "—") + " / 10";
    for (const group of Array.from(options.querySelectorAll("[data-mask-group]"))) {
      const inputs = Array.from(group.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
      group.querySelector("[data-group-count]")!.textContent = (current ? inputs.filter(input => input.checked).length : "—") + " / " + inputs.length;
    }
    if (profile === "custom" && previousProfile !== "custom") options.open = true;
    if (profile) previousProfile = profile;
    status.className = "integration__status";
    if (busy) status.textContent = t("Profil ve açık sekmeler denetleniyor…");
    else if (current?.hiddenItemsOnly) {
      status.className += " integration__status--info";
      status.textContent = t("Maskeler uygulandı. Tanınmayan öğeler gizli tutuluyor.");
    } else if (!current || current.unavailableTabs || current.blockedTabs || current.partialTabs) {
      status.className += " integration__status--warning";
      status.textContent = !current ? t("Günlük ayarlar okunamadı. Yeniden denetleyin.") :
        current.unavailableTabs ? current.unavailableTabs + t(" sekmeden güncel yanıt alınamadı. Ayrıntıları kontrol edin.") :
        current.blockedTabs ? current.blockedTabs + t(" sekmede doğrulama perdesi açık. Ayrıntıları kontrol edin.") :
        current.partialTabs + t(" sekmede koruma kısmi. Ayrıntıları kontrol edin.");
    } else if (!dailyActive(current.settings)) status.textContent = t("Günlük maskeler kapalı.");
    else if (!current.totalTabs) status.textContent = t("Profil kaydedildi. Açık WhatsApp Web sekmesi yok.");
    else {
      status.className += " integration__status--success";
      status.textContent = current.verifiedTabs + "/" + current.totalTabs + t(" sekmeden güncel doğrulama alındı.");
    }
    const label = busy ? t("Denetleniyor…") : current ? get<HTMLSelectElement>("dailyProfile").selectedOptions[0]!.text : t("Durum okunamadı");
    const tone = status.classList.contains("integration__status--warning") ? "warning"
      : status.classList.contains("integration__status--success") ? "active" : current?.hiddenItemsOnly && !busy ? "info" : "off";
    setOverview("daily", label, status.textContent ?? "", tone);
  };
}
