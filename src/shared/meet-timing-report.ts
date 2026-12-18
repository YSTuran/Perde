import { t } from "../locale/ui.js";
const EVENT_LABELS: Record<MeetingSignalType, string> = {
  "meeting-joined": t("Toplantıya katılım"),
  "capture-requested": t("Paylaşım isteği"),
  "capture-started": t("Yakalama başladı"),
  "capture-error": t("İptal / hata"),
  "capture-ended": t("Yakalama bitti"),
};

function ms(value: number | undefined): string {
  return value === undefined || !Number.isFinite(value) || value < 0 ? "—" : `${value.toFixed(1)} ms`;
}

// Page-origin timestamps are untrusted and cross-context clocks are approximate.
function approximateDelta(end: number | undefined, start: number): string {
  if (end === undefined || end < start || end - start > 60_000) return t("ölçülemedi");
  return t`${ms(end - start)} (yaklaşık)`;
}

export function formatMeetTimingReport(records: MeetTimingRecord[]): string {
  if (!records.length) return t("Henüz ölçüm yok. Bir paylaşım denemesi yapıp Yenile'ye basın.");
  const outcomes: Record<MeetTimingRecord["outcome"], string> = {
    verified: t("Sorgulanan sekmeler DOM onayı verdi"),
    partial: t("Koruma doğrulanamadı: eksik veya zaman aşımına uğrayan yanıt"),
    "no-tabs": t("WhatsApp sekmesi bulunamadı; başarı ölçümü yok"),
    observed: t("Kilit değişmedi"),
    failed: t("Kilit doğrulanamadı: işlem hatası"),
  };
  return [...records].reverse().map((record) => {
    const lines = [
      `${new Date(record.receivedAt).toISOString()} | ${EVENT_LABELS[record.type]}`,
      outcomes[record.outcome],
      t`Sinyal → worker: ${approximateDelta(record.receivedAt, record.sourceOccurredAt)}`,
      t`Yetki kontrolü: ${ms(record.authorizationMs)}`,
    ];
    if (record.sourceFrame) lines.push(t`Sinyal kaynağı: ${record.sourceFrame === "top" ? t("ana belge") : t("alt çerçeve")}`);
    if (record.totalTabs !== undefined) lines.push(t`DOM onayı: ${record.verifiedTabs}/${record.totalTabs} sekme`);
    if (record.persistenceMs !== undefined) lines.push(t`Kilit durumu kaydı: ${ms(record.persistenceMs)}`);
    if (record.deliveryMs !== undefined) lines.push(
      t`Yayın → ilk / son DOM yanıtı: ${ms(record.firstAckMs)} / ${ms(record.lastAckMs)}`,
      t`Yayın doğrulama süresi: ${ms(record.deliveryMs)}`,
      t`Sinyal → son DOM uygulaması: ${approximateDelta(record.lastDomAppliedAt, record.sourceOccurredAt)}`,
    );
    if (record.outcome === "partial") lines.push(t("Süreler yalnızca yanıtlayan sekmeler içindir."));
    return lines.join("\n");
  }).join("\n\n");
}
