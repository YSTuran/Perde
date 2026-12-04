import { dailyActive, dailyMasks } from "../shared/daily.js";

export function initDailyPanel(onStatus: (value: DailyStatus | null) => void): void {
  const get = <T extends HTMLElement>(id: string): T => {
    const node = document.getElementById(id);
    if (!node) throw new Error("Missing daily control: " + id);
    return node as T;
  };
  const profile = get<HTMLSelectElement>("dailyProfile");
  const inputs = { names: get<HTMLInputElement>("dailyNames"),
    avatars: get<HTMLInputElement>("dailyAvatars"), previews: get<HTMLInputElement>("dailyPreviews") };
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
    const mask = settings ? dailyMasks(settings) : { names: false, avatars: false, previews: false };
    for (const key of ["names", "avatars", "previews"] as const) {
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
    const { totalTabs, verifiedTabs, partialTabs, blockedTabs, unavailableTabs } = current;
    const notes: string[] = [];
    if (partialTabs) notes.push(partialTabs + " sekmede tanınmayan sohbet satırları tamamen gizlendi.");
    if (blockedTabs) notes.push(blockedTabs + " sekmede liste tanınamadı; sayfa perdeyle kapatıldı.");
    if (unavailableTabs) notes.push(unavailableTabs + " sekmeden güncel yanıt alınamadı. WhatsApp sekmesini yenileyin.");
    if (notes.length) {
      status.className += " integration__status--warning";
      status.textContent = notes.join(" ") + " Gerekirse günlük profili kapatabilirsiniz.";
    } else if (!dailyActive(current.settings)) {
      status.textContent = totalTabs
        ? "Günlük maskeler kapalı; " + verifiedTabs + "/" + totalTabs + " sekme doğruladı. Sunum kilidi ayrı çalışır."
        : "Günlük maskeler kapalı. Sunum kilidi ayrı çalışır.";
    } else if (!totalTabs) {
      status.textContent = "Profil kaydedildi. Açık WhatsApp Web sekmesi bulunamadı; görünüm henüz doğrulanmadı.";
    } else {
      status.className += " integration__status--success";
      status.textContent = verifiedTabs + "/" + totalTabs + " sekmenin sohbet listesinde seçili maskeler uygulandı. Açık konuşma bu kapsama girmez.";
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
