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
    return setOverview("lock", "Doğrulanamadı", "Perde veya metin değişimi tüm sekmelerde doğrulanamadı.", "warning");
  if (mode === "unlocked")
    return setOverview("lock", "Kapalı", "WhatsApp için tam ekran perdesi kapalı.", "off");
  const verified = check?.totalTabs ? "Son kilitlemede " + check.verifiedTabs + "/" + check.totalTabs + " sekme doğruladı."
    : "Son kilitlemede açık WhatsApp sekmesi yoktu.";
  if (check && check.verifiedTabs < check.totalTabs)
    return setOverview("lock", "Doğrulanamadı", verified, "warning");
  if (presentation?.phase === "showing")
    return setOverview("lock", "Kilitli", "Hedef sekmede onaylı sunum metni gösteriliyor.", "info");
  const detail = check ? verified : "Kilit ayarı etkin. Bu menüde sekme onayı alınmadı.";
  setOverview("lock", "Kilitli", detail, "info");
}

type MeetingStatus = Omit<MeetIntegrationStatus, "openMeetTabs" | "readyMeetTabs">;

export function showMeetingOverview(platform: MeetingPlatform, status: MeetingStatus | null,
  busy: boolean, open = 0, ready = 0): void {
  if (busy) return setOverview(platform, "Denetleniyor…", "", "off");
  if (!status) return setOverview(platform, "Durum okunamadı", "Toplantı ayarından yeniden denetleyin.", "warning");
  if (!status.enabled) return setOverview(platform, "Kapalı", "Otomatik kilit kapalı.", "off");
  if (!status.permissionGranted || !status.scriptsRegistered || status.reloadRequired || ready < open)
    return setOverview(platform, "Doğrulanamadı", "Paylaşım algılama hazır değil. Toplantı ayarını kontrol edin.", "warning");
  if (status.lockOnJoin && status.joinDetection.unverifiedTabs)
    return setOverview(platform, "Katılım doğrulanamadı", "Katılım kilidi için toplantı durumunu denetleyin.", "warning");
  const trigger = status.lockOnJoin ? "Katılımda ve paylaşımda kilitleme." : "Paylaşımda kilitleme.";
  setOverview(platform, "Açık", (open ? ready + "/" + open + " sekme hazır. " : "Açık toplantı sekmesi yok. ") + trigger,
    open ? "active" : "info");
}
