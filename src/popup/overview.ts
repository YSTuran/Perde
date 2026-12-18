import { t } from "../locale/ui.js";
type Tone = "off" | "info" | "warning" | "active";
type OverviewRow = "daily" | "lock" | MeetingPlatform;

export function setOverview(row: OverviewRow, label: string, detail: string, tone: Tone): void {
  const badge = document.getElementById(row + "OverviewState")!;
  const note = document.getElementById(row + "OverviewDetail")!;
  badge.className = tone === "active" ? "status" : "status status--" + tone;
  if (badge.textContent !== label) badge.textContent = label;
  if (note.textContent !== detail) note.textContent = detail;
}

export function showLockOverview(mode: ProtectionMode, presentation?: PresentationStatus, check?: VerificationResult): void {
  if (presentation?.unverified)
    return setOverview("lock", t("Doğrulanamadı"), t("Perde veya metin değişimi tüm sekmelerde doğrulanamadı."), "warning");
  if (mode === "unlocked")
    return setOverview("lock", t("Kapalı"), t("WhatsApp için tam ekran perdesi kapalı."), "off");
  const verified = check?.totalTabs ? t("Son kilitlemede ") + check.verifiedTabs + "/" + check.totalTabs + t(" sekme doğruladı.")
    : t("Son kilitlemede açık WhatsApp sekmesi yoktu.");
  if (check && check.verifiedTabs < check.totalTabs)
    return setOverview("lock", t("Doğrulanamadı"), verified, "warning");
  if (presentation?.phase === "showing")
    return setOverview("lock", t("Kilitli"), t("Hedef sekmede onaylı sunum metni gösteriliyor."), "info");
  const detail = check ? verified : t("Kilit ayarı etkin. Bu menüde sekme onayı alınmadı.");
  setOverview("lock", t("Kilitli"), detail, "info");
}

type MeetingStatus = Omit<MeetIntegrationStatus, "openMeetTabs" | "readyMeetTabs">;

export function showMeetingOverview(platform: MeetingPlatform, status: MeetingStatus | null,
  busy: boolean, open = 0, ready = 0): void {
  if (busy) return setOverview(platform, t("Denetleniyor…"), "", "off");
  if (!status) return setOverview(platform, t("Durum okunamadı"), t("Toplantı ayarından yeniden denetleyin."), "warning");
  if (!status.enabled) return setOverview(platform, t("Kapalı"), t("Otomatik kilit kapalı."), "off");
  if (!status.permissionGranted || !status.scriptsRegistered || status.reloadRequired || ready < open)
    return setOverview(platform, t("Doğrulanamadı"), t("Paylaşım algılama hazır değil. Toplantı ayarını kontrol edin."), "warning");
  if (status.lockOnJoin && status.joinDetection.unverifiedTabs)
    return setOverview(platform, t("Katılım doğrulanamadı"), t("Katılım kilidi için toplantı durumunu denetleyin."), "warning");
  const trigger = status.lockOnJoin ? t("Katılımda ve paylaşımda kilitleme.") : t("Paylaşımda kilitleme.");
  setOverview(platform, t("Açık"), (open ? ready + "/" + open + t(" sekme hazır. ") : t("Açık toplantı sekmesi yok. ")) + trigger,
    open ? "active" : "info");
}
