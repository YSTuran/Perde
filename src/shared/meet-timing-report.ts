const EVENT_LABELS: Record<MeetingSignalType, string> = {
  "meeting-joined": "Toplantıya katılım",
  "capture-requested": "Paylaşım isteği",
  "capture-started": "Yakalama başladı",
  "capture-error": "İptal / hata",
  "capture-ended": "Yakalama bitti",
};

function ms(value: number | undefined): string {
  return value === undefined || !Number.isFinite(value) || value < 0 ? "—" : `${value.toFixed(1)} ms`;
}

// Page-origin timestamps are untrusted and cross-context clocks are approximate.
function approximateDelta(end: number | undefined, start: number): string {
  if (end === undefined || end < start || end - start > 60_000) return "ölçülemedi";
  return `${ms(end - start)} (yaklaşık)`;
}

export function formatMeetTimingReport(records: MeetTimingRecord[]): string {
  if (!records.length) return "Henüz ölçüm yok. Bir paylaşım denemesi yapıp Yenile'ye basın.";
  const outcomes: Record<MeetTimingRecord["outcome"], string> = {
    verified: "Sorgulanan sekmeler DOM onayı verdi",
    partial: "Koruma doğrulanamadı: eksik veya zaman aşımına uğrayan yanıt",
    "no-tabs": "WhatsApp sekmesi bulunamadı; başarı ölçümü yok",
    observed: "Kilit değişmedi",
    failed: "Kilit doğrulanamadı: işlem hatası",
  };
  return [...records].reverse().map((record) => {
    const lines = [
      `${new Date(record.receivedAt).toISOString()} | ${EVENT_LABELS[record.type]}`,
      outcomes[record.outcome],
      `Sinyal → worker: ${approximateDelta(record.receivedAt, record.sourceOccurredAt)}`,
      `Yetki kontrolü: ${ms(record.authorizationMs)}`,
    ];
    if (record.sourceFrame) lines.push(`Sinyal kaynağı: ${record.sourceFrame === "top" ? "ana belge" : "alt çerçeve"}`);
    if (record.totalTabs !== undefined) lines.push(`DOM onayı: ${record.verifiedTabs}/${record.totalTabs} sekme`);
    if (record.persistenceMs !== undefined) lines.push(`Kilit durumu kaydı: ${ms(record.persistenceMs)}`);
    if (record.deliveryMs !== undefined) lines.push(
      `Yayın → ilk / son DOM yanıtı: ${ms(record.firstAckMs)} / ${ms(record.lastAckMs)}`,
      `Yayın doğrulama süresi: ${ms(record.deliveryMs)}`,
      `Sinyal → son DOM uygulaması: ${approximateDelta(record.lastDomAppliedAt, record.sourceOccurredAt)}`,
    );
    if (record.outcome === "partial") lines.push("Süreler yalnızca yanıtlayan sekmeler içindir.");
    return lines.join("\n");
  }).join("\n\n");
}
