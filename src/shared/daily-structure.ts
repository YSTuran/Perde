// The report contains counts for fixed selectors only.
export const STRUCTURE_LABELS = {
  main: "Konuşma alanı (#main)", directHeader: "Doğrudan başlık", nestedHeader: "Başlık",
  headerAvatarCandidates: "Başlık denetiminde bulunan fotoğraf adayları",
  headerTitle: "Başlık test kimliği", alternateTitle: "Alternatif başlık kimliği", titledHeader: "Başlıkta title taşıyan öğe",
  pane: "Liste alanı (#pane-side)", roleRows: "Listede satır rolleri", cellRows: "Listede hücre kimliği",
  listRows: "Listede list-item kimliği", cellTitles: "Listede başlık kimliği", previews: "Listede önizleme kimliği",
  messageRegion: "Mesaj alanı kimliği", messageRows: "Gelen/giden sınıfını taşıyan mesaj satırları", footer: "Yazma bölümü",
  editors: "Düzenlenebilir alan", dialogs: "İletişim kutuları",
  messageContainers: "Mesaj kapsayıcısı kimliği", messageRoleRows: "Mesaj alanında satır rolleri",
  messageTextFields: "Mesaj metni kimlikleri", sendIcons: "Gönder simgeleri", micIcons: "Mikrofon simgeleri",
  maskedMessageRows: "Mesaj maskesinin tanıdığı satırlar", maskedMediaRows: "Medya içeriği maskelenen satırlar",
  plainMediaRows: "Medya denetiminde düz metin olarak tanınan satırlar", blockedChatRows: "Tamamı engellenen sohbet satırları",
  hoverSamples: "Faredeki mesaj için alınan örnek sayısı",
  hoverImages: "Faredeki mesajda görsel öğeleri", hoverImagesInButtons: "Bunlardan düğme içindeki görseller",
  hoverImageThumbs: "Faredeki mesajda medya önizleme öğeleri", hoverOtherMedia: "Faredeki mesajda diğer medya işaretleri",
  hoverBackgrounds: "Faredeki mesajda arka plan görselleri",
  hoverGradientBackgrounds: "Faredeki mesajda renk geçişli arka planlar",
  hoverMediaBackgrounds: "Faredeki mesajda diğer arka plan görselleri", hoverInlineUrls: "Faredeki mesajda satır içi görsel stilleri",
  hoverTitles: "Faredeki mesajda başlık nitelikleri", hoverRowsMarkedMedia: "Faredeki mesaj medya olarak işaretlendi (1/0)",
  infoDrawers: "Bilgi paneli kimlikleri",
  welcomeRecognized: "Başlangıç ekranı tanındı (1/0)", checkedListRows: "Denetlenen liste satırları",
  missingAvatar: "Fotoğrafı bulunamayan satırlar", missingTitle: "Başlığı bulunamayan satırlar",
  missingPreview: "Önizlemesi bulunamayan satırlar", rowTooltips: "Başlık niteliği taşıyan satırlar",
  unknownBranches: "Tanınmayan liste bölümleri", blockedRows: "Engellenen liste öğeleri",
} as const;

export function validStructure(value: unknown): value is DailyStructure {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return Object.keys(STRUCTURE_LABELS).every((key) =>
    Number.isInteger(data[key]) && Number(data[key]) >= 0 && Number(data[key]) <= 99);
}
