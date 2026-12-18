import { t, errorText } from "../locale/ui.js";
import { validIdleSettings, type IdleMinutes, type IdleSettings } from "../shared/idle.js";

export function initPrivacyExtras(): void {
  const element = <T extends HTMLElement>(id: string): T => {
    const node = document.getElementById(id);
    if (!node) throw new Error(t("Eksik gizlilik denetimi."));
    return node as T;
  };
  const hover = element<HTMLInputElement>("revealHover"), idle = element<HTMLInputElement>("idleToggle");
  const minutes = element<HTMLSelectElement>("idleMinutes"), status = element("privacyExtraStatus");
  let current: IdleSettings | null = null;
  function render(busy = false): void {
    idle.checked = current?.enabled === true;
    minutes.value = String(current?.minutes ?? 5);
    idle.disabled = minutes.disabled = busy || !current;
  }
  async function send(settings?: IdleSettings): Promise<IdleSettings> {
    const reply: RuntimeReply = await chrome.runtime.sendMessage(settings
      ? { kind: "SET_IDLE_SETTINGS", settings } satisfies RuntimeRequest
      : { kind: "GET_IDLE_SETTINGS" } satisfies RuntimeRequest);
    if (!reply.ok || !("idle" in reply) || !validIdleSettings(reply.idle))
      throw new Error(reply.ok ? t("Ayar okunamadı.") : reply.error);
    return reply.idle;
  }
  void chrome.storage.local.get("perdeRevealHover").then((value) => {
    hover.checked = value.perdeRevealHover === true; hover.disabled = false;
  }).catch(() => { status.textContent = t("Geçici gösterim ayarı okunamadı."); });
  hover.addEventListener("change", () => {
    const enabled = hover.checked;
    hover.disabled = true;
    void chrome.storage.local.set({ perdeRevealHover: enabled }).then(() => {
      status.textContent = enabled ? t("Üzerine gelince gösterim açık.") : t("Üzerine gelince gösterim kapalı.");
    }).catch(() => { hover.checked = !enabled; status.textContent = t("Ayar kaydedilemedi."); })
      .finally(() => { hover.disabled = false; });
  });
  void send().then((value) => { current = value; render(); })
    .catch(() => { status.textContent = t("Hareketsizlik ayarı okunamadı."); });

  async function save(enabled: boolean, duration: IdleMinutes): Promise<void> {
    render(true);
    try {
      // Request directly from the change gesture before any other async work.
      if (enabled && !current?.enabled) {
        const granted = await chrome.permissions.request({ permissions: ["idle"] });
        if (!granted) { status.textContent = t("Chrome izni verilmedi. Otomatik kilit kapalı."); return; }
      }
      current = await send({ enabled, minutes: duration });
      status.textContent = current.enabled ? t("Hareketsizlik kilidi açık.") : t("Hareketsizlik kilidi kapalı.");
      if (!enabled) await chrome.permissions.remove({ permissions: ["idle"] }).catch(() => false);
    } catch (error) {
      status.textContent = error instanceof Error ? errorText(error.message) : t("Ayar kaydedilemedi.");
    } finally { render(); }
  }
  idle.addEventListener("change", () => { void save(idle.checked, Number(minutes.value) as IdleMinutes); });
  minutes.addEventListener("change", () => { void save(current?.enabled === true, Number(minutes.value) as IdleMinutes); });
}
