// Only fixed codes/counts cross the worker boundary; never exception text,
// stack traces, DOM contents, URLs or tab titles.
export const DAILY_DIAGNOSTICS: Record<DailyDiagnosticCode, string> = {
  discarded: "Sekme Chrome tarafından askıya alınmış. WhatsApp sekmesini açıp yenileyin.",
  connection: "İçerik betiğiyle bağlantı kurulamadı veya bağlantı kesildi. Uzantıyı ve WhatsApp sekmesini yenileyin.",
  timeout: "Sekmenin durum yanıtı 1,5 saniye içinde gelmedi.",
  reply: "Sekme beklenen günlük durum yanıtını vermedi.",
  version: "Sekmenin rapor sürümü uyumsuz. Uzantıyı ve WhatsApp sekmesini yenileyin.",
  revision: "Sekme farklı bir ayar revizyonu bildirdi. Günlük durumu yeniden denetleyin.",
  status: "Yanıt geldi ancak alan durumları tutarsız olduğu için kabul edilmedi.",
  pending: "Sekme günlük ayar doğrulamasını henüz tamamlayamadı.",
  list: "Liste denetimi beklenmeyen bir hatayla kesildi.",
  "list-limit": "Liste denetimi 2.000 kapsayıcı sınırını aştı.",
  header: "Başlık denetimi beklenmeyen bir hatayla kesildi.",
  messages: "Mesaj denetimi beklenmeyen bir hatayla kesildi.",
  media: "Medya denetimi beklenmeyen bir hatayla kesildi.",
  composer: "Yazma alanı denetimi beklenmeyen bir hatayla kesildi.",
  search: "Arama denetimi beklenmeyen bir hatayla kesildi.",
  info: "Bilgi paneli denetimi beklenmeyen bir hatayla kesildi.",
  coordinator: "Günlük korumanın ortak denetimi beklenmeyen bir hatayla kesildi.",
};
export function isEvaluationError(value: unknown): value is DailyEvaluationError {
  return typeof value === "string" &&
    ["list", "list-limit", "header", "messages", "media", "composer", "search", "info", "coordinator"].includes(value);
}
