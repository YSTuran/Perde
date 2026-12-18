import { t } from "../locale/ui.js";
import { TEAMS_ORIGIN_PATTERNS } from "../shared/teams.js";
import { formatMeetTimingReport } from "../shared/meet-timing-report.js";

import { showMeetingOverview } from "./overview.js";

export function initTeamsPanel(refreshState: () => Promise<boolean>): void {
  const element = <T extends HTMLElement>(id: string): T => {
    const value = document.getElementById(id);
    if (!value) throw new Error(`Missing Teams element: ${id}`);
    return value as T;
  };
  const toggle = element<HTMLInputElement>("teamsToggle");
  const joinToggle = element<HTMLInputElement>("teamsJoinToggle");
  const options = element<HTMLDivElement>("teamsJoinOptions");
  const status = element<HTMLParagraphElement>("teamsStatus");
  const joinStatus = element<HTMLParagraphElement>("teamsJoinStatus");
  const check = element<HTMLButtonElement>("refreshTeamsButton");
  const feedback = element<HTMLParagraphElement>("teamsFeedback");
  const details = element<HTMLDetailsElement>("teamsDiagnostics");
  const report = element<HTMLPreElement>("teamsTimingReport");
  const refresh = element<HTMLButtonElement>("refreshTeamsTimingButton");
  const clear = element<HTMLButtonElement>("clearTeamsTimingButton");
  let current: TeamsIntegrationStatus | null = null, busy = false, checking = false, measuring = false;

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
    showMeetingOverview("teams", current, busy || checking, current?.openTeamsTabs, current?.readyTeamsTabs);
    toggle.checked = current?.enabled === true;
    toggle.disabled = busy || checking || current === null;
    joinToggle.checked = current?.lockOnJoin === true;
    joinToggle.disabled = busy || checking || !current?.enabled;
    options.classList.toggle("join-options--disabled", !current?.enabled);
    check.disabled = busy || checking;
    check.textContent = checking ? t("Denetleniyor…") : t("Durumu denetle");
    check.setAttribute("aria-busy", String(checking));
    status.className = "integration__status";
    joinStatus.className = "integration__status";
    if (busy) status.textContent = t("Teams ayarları güncelleniyor…");
    else if (!current) {
      status.className += " integration__status--warning";
      status.textContent = t("Teams durumu okunamadı. Durumu denetle ile tekrar deneyin.");
    }
    else if (!current.enabled) status.textContent = t("Kapalı. Açarken yalnızca Teams'in üç web adresi için site izni istenir.");
    else if (!current.scriptsRegistered || current.reloadRequired) {
      status.className += " integration__status--warning";
      status.textContent = t("Teams paylaşım gözlemcisi doğrulanamadı. Açık Teams Web sekmelerini yenileyip tekrar denetleyin.");
    } else if (current.openTeamsTabs === 0) status.textContent = t("Açık. Teams Web toplantı sekmesi açıp durumu denetleyin.");
    else {
      status.className += " integration__status--success";
      status.textContent = t`${current.readyTeamsTabs} Teams sekmesinde sinyal köprüsü yanıtladı. Canlı paylaşım testi gerekli.`;
      if (current.lastEvent) {
        const names: Record<MeetingSignalType, string> = {
          "meeting-joined": t("Katılım algılandı"), "capture-requested": t("Paylaşım istendi"),
          "capture-started": t("Yakalama başladı"), "capture-error": t("İptal / hata"), "capture-ended": t("Yakalama bitti"),
        };
        status.textContent += t` Son olay: ${names[current.lastEvent.type]}.`;
      }
    }
    if (!current?.enabled) joinStatus.textContent = t("Teams otomatik koruması açıkken kullanılabilir. Tercihiniz saklanır.");
    else if (!current.lockOnJoin) joinStatus.textContent = t("Kapalı. Otomatik kilit paylaşım isteğinde uygulanır.");
    else {
      const d = current.joinDetection, messages: string[] = [];
      if (d.unavailableTabs) messages.push(t`${d.unavailableTabs} sekmede katılım gözlemcisi yanıt vermedi. Teams sekmesini yenileyin.`);
      if (d.unknownTabs) messages.push(t`${d.unknownTabs} sekmede görüşme kontrolleri tanınamadı. Katıldıysanız manuel kilidi kullanın.`);
      if (d.pendingTabs) messages.push(t("Katılım algılandı; kilit yanıtı bekleniyor. Biraz sonra tekrar denetleyin."));
      if (d.failedTabs) messages.push(t("Katılım algılandı ancak WhatsApp kilidi doğrulanamadı. Manuel kilidi kontrol edin."));
      if (d.unverifiedTabs) joinStatus.className += " integration__status--warning";
      joinStatus.textContent = messages.join(" ") || (d.joinedTabs
        ? t`${d.joinedTabs} sekmede katılım algılandı ve erken kilit uygulandı. Güncel kilit durumu üstte gösterilir.`
        : t("Katılım bekleniyor. Hazırlık ve bekleme odası katılım sayılmaz."));
    }
  }

  async function load(): Promise<boolean> {
    try {
      const reply = await send({ kind: "GET_TEAMS_INTEGRATION" });
      if (!reply?.ok || !("teams" in reply)) throw new Error("Invalid status");
      current = reply.teams;
      return true;
    } catch { current = null; return false; }
    finally { render(); }
  }

  async function update(enabled: boolean, join = false): Promise<void> {
    if (busy || checking) return;
    busy = true; feedback.textContent = ""; render();
    try {
      // Must remain directly in the click/change event for Chrome's permission prompt.
      if (!join && enabled && !(await chrome.permissions.request({ origins: TEAMS_ORIGIN_PATTERNS }))) {
        feedback.textContent = t("Teams izni verilmedi. Manuel kilit kullanılabilir.");
        await load(); return;
      }
      const reply = await send({ kind: join ? "SET_TEAMS_JOIN_LOCK" : "SET_TEAMS_INTEGRATION", enabled });
      if (!reply?.ok || !("teams" in reply)) throw new Error("Setting failed");
      current = reply.teams;
      if (!join && !enabled) {
        await chrome.permissions.remove({ origins: TEAMS_ORIGIN_PATTERNS });
        await load();
      }
      await refreshState();
      feedback.textContent = join
        ? enabled ? t("Katılım kilidi açıldı. Görüşme kontrolleri tanındığında bir kez uygulanır.") : t("Katılım kilidi kapatıldı; mevcut perde korunur.")
        : enabled ? t("Teams otomasyonu açıldı. Önceden açık Teams Web sekmelerini yenileyin.") : t("Teams otomasyonu kapatıldı; mevcut perde korunur.");
    } catch {
      feedback.textContent = t("Teams ayarı kaydedilemedi. Durumu denetleyin.");
      await load();
    } finally { busy = false; render(); }
  }

  async function inspect(): Promise<void> {
    if (checking || busy) return;
    checking = true; feedback.textContent = t("Teams katılımı ve WhatsApp kilidi denetleniyor…"); render();
    try {
      const ok = await load(), stateOk = await refreshState();
      feedback.textContent = ok && stateOk
        ? t`Denetim tamamlandı (${new Intl.DateTimeFormat(t("tr-TR"), { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(Date.now())}). Sonuç yukarıda.`
        : t("Denetim tamamlanamadı. Tekrar deneyin; gerekirse uzantıyı ve Teams sekmesini yenileyin.");
    } finally { checking = false; render(); }
  }

  async function measurements(erase = false): Promise<void> {
    if (measuring) return;
    measuring = true; refresh.disabled = clear.disabled = true;
    try {
      const reply = await send({ kind: erase ? "CLEAR_TEAMS_DIAGNOSTICS" : "GET_TEAMS_DIAGNOSTICS" });
      if (!reply?.ok || !("diagnostics" in reply)) throw new Error("No measurements");
      report.textContent = formatMeetTimingReport(reply.diagnostics.records);
    } catch { report.textContent = t("Teams ölçümleri okunamadı."); }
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
