import { ZOOM_ORIGIN_PATTERN } from "../shared/zoom.js";
import { formatMeetTimingReport } from "../shared/meet-timing-report.js";

import { showMeetingOverview } from "./overview.js";

export function initZoomPanel(refreshState: () => Promise<boolean>): void {
  const element = <T extends HTMLElement>(id: string): T => {
    const value = document.getElementById(id);
    if (!value) throw new Error(`Missing Zoom element: ${id}`);
    return value as T;
  };
  const toggle = element<HTMLInputElement>("zoomToggle");
  const joinToggle = element<HTMLInputElement>("zoomJoinToggle");
  const options = element<HTMLDivElement>("zoomJoinOptions");
  const status = element<HTMLParagraphElement>("zoomStatus");
  const joinStatus = element<HTMLParagraphElement>("zoomJoinStatus");
  const check = element<HTMLButtonElement>("refreshZoomButton");
  const feedback = element<HTMLParagraphElement>("zoomFeedback");
  const details = element<HTMLDetailsElement>("zoomDiagnostics");
  const report = element<HTMLPreElement>("zoomTimingReport");
  const refresh = element<HTMLButtonElement>("refreshZoomTimingButton");
  const clear = element<HTMLButtonElement>("clearZoomTimingButton");
  let current: ZoomIntegrationStatus | null = null, busy = false, checking = false, measuring = false;

  async function send(request: RuntimeRequest): Promise<RuntimeReply> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        chrome.runtime.sendMessage(request),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("No response")), 6000); }),
      ]) as RuntimeReply;
    } finally { clearTimeout(timer); }
  }

  function render(): void {
    showMeetingOverview("zoom", current, busy || checking, current?.openZoomTabs, current?.readyZoomTabs);
    toggle.checked = current?.enabled === true;
    toggle.disabled = busy || checking || current === null;
    joinToggle.checked = current?.lockOnJoin === true;
    joinToggle.disabled = busy || checking || !current?.enabled;
    options.classList.toggle("join-options--disabled", !current?.enabled);
    check.disabled = busy || checking;
    check.textContent = checking ? "Denetleniyor…" : "Durumu denetle";
    check.setAttribute("aria-busy", String(checking));
    status.className = "integration__status";
    joinStatus.className = "integration__status";
    if (busy) status.textContent = "Zoom ayarları güncelleniyor…";
    else if (!current) {
      status.className += " integration__status--warning";
      status.textContent = "Zoom durumu okunamadı. Durumu denetle ile tekrar deneyin.";
    }
    else if (!current.enabled) status.textContent = "Kapalı. Açarken yalnızca zoom.us ve alt alanları için site izni istenir.";
    else if (!current.scriptsRegistered || current.reloadRequired) {
      status.className += " integration__status--warning";
      status.textContent = "Zoom paylaşım gözlemcisi doğrulanamadı. Açık Zoom Web sekmelerini yenileyip tekrar denetleyin.";
    } else if (current.openZoomTabs === 0) status.textContent = "Açık. Zoom Web toplantı sekmesi açıp durumu denetleyin.";
    else {
      status.className += " integration__status--success";
      status.textContent = `${current.readyZoomTabs} Zoom sekmesinde sinyal köprüsü yanıtladı. Canlı paylaşım testi gerekli.`;
      if (current.lastEvent) {
        const names: Record<MeetingSignalType, string> = {
          "meeting-joined": "Katılım algılandı", "capture-requested": "Paylaşım istendi",
          "capture-started": "Yakalama başladı", "capture-error": "İptal / hata", "capture-ended": "Yakalama bitti",
        };
        status.textContent += ` Son olay: ${names[current.lastEvent.type]}.`;
      }
    }
    if (!current?.enabled) joinStatus.textContent = "Zoom otomatik koruması açıkken kullanılabilir. Tercihiniz saklanır.";
    else if (!current.lockOnJoin) joinStatus.textContent = "Kapalı. Otomatik kilit paylaşım isteğinde uygulanır.";
    else {
      const d = current.joinDetection, messages: string[] = [];
      if (d.unavailableTabs) messages.push(`${d.unavailableTabs} sekmede katılım gözlemcisi yanıt vermedi. Zoom sekmesini yenileyin.`);
      if (d.unknownTabs) messages.push(`${d.unknownTabs} sekmede görüşme kontrolleri tanınamadı. Katıldıysanız manuel kilidi kullanın.`);
      if (d.pendingTabs) messages.push("Katılım algılandı; kilit yanıtı bekleniyor. Biraz sonra tekrar denetleyin.");
      if (d.failedTabs) messages.push("Katılım algılandı ancak WhatsApp kilidi doğrulanamadı. Manuel kilidi kontrol edin.");
      if (d.unverifiedTabs) joinStatus.className += " integration__status--warning";
      joinStatus.textContent = messages.join(" ") || (d.joinedTabs
        ? `${d.joinedTabs} sekmede katılım algılandı ve erken kilit uygulandı. Güncel kilit durumu üstte gösterilir.`
        : "Katılım bekleniyor. Hazırlık ve bekleme odası katılım sayılmaz.");
    }
  }

  async function load(): Promise<boolean> {
    try {
      const reply = await send({ kind: "GET_ZOOM_INTEGRATION" });
      if (!reply?.ok || !("zoom" in reply)) throw new Error("Invalid status");
      current = reply.zoom;
      return true;
    } catch { current = null; return false; }
    finally { render(); }
  }

  async function update(enabled: boolean, join = false): Promise<void> {
    if (busy || checking) return;
    busy = true; feedback.textContent = ""; render();
    try {
      // Must remain directly in the click/change event for Chrome's permission prompt.
      if (!join && enabled && !(await chrome.permissions.request({ origins: [ZOOM_ORIGIN_PATTERN] }))) {
        feedback.textContent = "Zoom izni verilmedi. Manuel kilit kullanılabilir.";
        await load(); return;
      }
      const reply = await send({ kind: join ? "SET_ZOOM_JOIN_LOCK" : "SET_ZOOM_INTEGRATION", enabled });
      if (!reply?.ok || !("zoom" in reply)) throw new Error("Setting failed");
      current = reply.zoom;
      if (!join && !enabled) {
        await chrome.permissions.remove({ origins: [ZOOM_ORIGIN_PATTERN] });
        await load();
      }
      await refreshState();
      feedback.textContent = join
        ? enabled ? "Katılım kilidi açıldı. Görüşme kontrolleri tanındığında bir kez uygulanır." : "Katılım kilidi kapatıldı; mevcut perde korunur."
        : enabled ? "Zoom otomasyonu açıldı. Önceden açık Zoom Web sekmelerini yenileyin." : "Zoom otomasyonu kapatıldı; mevcut perde korunur.";
    } catch {
      feedback.textContent = "Zoom ayarı kaydedilemedi. Durumu denetleyin.";
      await load();
    } finally { busy = false; render(); }
  }

  async function inspect(): Promise<void> {
    if (checking || busy) return;
    checking = true; feedback.textContent = "Zoom katılımı ve WhatsApp kilidi denetleniyor…"; render();
    try {
      const ok = await load(), stateOk = await refreshState();
      feedback.textContent = ok && stateOk
        ? `Denetim tamamlandı (${new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(Date.now())}). Sonuç yukarıda.`
        : "Denetim tamamlanamadı. Tekrar deneyin; gerekirse uzantıyı ve Zoom sekmesini yenileyin.";
    } finally { checking = false; render(); }
  }

  async function measurements(erase = false): Promise<void> {
    if (measuring) return;
    measuring = true; refresh.disabled = clear.disabled = true;
    try {
      const reply = await send({ kind: erase ? "CLEAR_ZOOM_DIAGNOSTICS" : "GET_ZOOM_DIAGNOSTICS" });
      if (!reply?.ok || !("diagnostics" in reply)) throw new Error("No measurements");
      report.textContent = formatMeetTimingReport(reply.diagnostics.records);
    } catch { report.textContent = "Zoom ölçümleri okunamadı."; }
    finally { measuring = false; refresh.disabled = clear.disabled = false; }
  }

  toggle.addEventListener("change", () => { void update(toggle.checked); });
  joinToggle.addEventListener("change", () => { void update(joinToggle.checked, true); });
  check.addEventListener("click", () => { void inspect(); });
  details.addEventListener("toggle", () => { if (details.open) void measurements(); });
  refresh.addEventListener("click", () => { void measurements(); });
  clear.addEventListener("click", () => { void measurements(true); });
  void load().then(() => refreshState());
}
