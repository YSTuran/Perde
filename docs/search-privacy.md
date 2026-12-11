# Arama maskesi (0.12.0)

**Günlük gizlilik → Aramada gizle → Arama metni ve sonuçları** bağımsız bir seçenektir. Ortak alan profilinde kapalıdır. Özel profil tercihi korur; 0.14.0’dan itibaren [Yoğun gizlilik](daily-privacy.md) bu maskeyi diğer günlük maskelerle birlikte açar.

Genel arama kutusuna yazılan sorgu, arama sırasında kişi/grup isimleri, avatarlar ve mesaj önizlemeleri gizlenir. Konuşma içi arama panelinde sorgu, başlık ve sonuç içeriği de kapanır. Tanınan sonuçlar **Sonuç gizli** yer tutucusu üzerinden seçilebilir; desteklenen temizleme, geri ve kapatma kontrolleri kullanılabilir kalır. Sonuç seçildiğinde açılan sohbetin başlığı ve mesajları kendi maske tercihlerine bağlıdır. İçeriği görmek için otomatik açılma veya fareyle geçici gösterme yoktur.

Genel arama kutusu odaklandığında son aramalar da korunur. Sorgu doluyken veya tanınan arama sonuçları/geçmişi görünürken ilgili bölge kapalı kalır. Arama kapandığında normal liste seçili liste maskelerine döner. Sorgunun yalnızca boş/dolu durumu denetlenir; metni, sonuçları, kişi adlarını veya resim adreslerini kaydeden ya da ağa gönderen bir işlem yoktur.

## Uygulama ve sınırlar

- Kod `src/content/daily-search.ts`, stiller `public/content/search.css` içindedir. Mevcut gözlemci ve küçük olay dinleyicileri kullanılır; sorgu yazmak konuşmayı/başlığı yeniden taratmaz. Yeni izin veya bağımlılık yoktur.
- Genel alan `#side`, sonuçlar `#pane-side` ve tanınan liste/sonuç bölgeleri üzerinden ayrılır. Normal listeyle arama sonuçlarının aynı alanı paylaşması desteklenir; arama etkinken liste `covered` durumuyla doğrulanır, sahte satır sayısı üretilmez.
- Sağdaki `drawer-right` ve açık arama işaretleri desteklenir. Tanınan başlık arama düğmesine basıldıktan sonra panel gecikirse koruma doğrulanana kadar sayfa kapatılır. Daha önce tanınan panel işaretini kaybederse gizli tutulur. Bilinmeyen veya düzenlenebilir alan içeren sağ paneller tedbirli olarak gizlenebilir; bu davranış kişi/grup panellerinin tam desteklendiği anlamına gelmez.
- Arama kutusunun opaklığı sıfırdır; gerçek düzenleme ve seçim korunur. Sonuçların alt öğeleri gizlidir; birincil yerel satır ve güvenle tanınan kontroller sabit etiketle açılır. Yerel araç ipucu, özel bileşen veya belirsiz yapıda etkileşim açılmaz. Mutlak/sabit konumlu sanal satırların yerleşimi korunur.
- Her sonuç bölgesinde en fazla 250 satır, panelde en fazla 300 kontrol ve etkileşim yolunda en fazla 20 ata değerlendirilir. Sınır aşılırsa görünürlük açılmaz ve kısmi durum gösterilir. Belirsiz genel alan gizlenir; güvenli sınır bulunamazsa tam uyarı perdesi kullanılır.
- 0.12.0’da ayarlar aynı anahtarda şema 6 kullanıyordu. Şema 1–5 mevcut tercihleri koruyarak taşınır; yeni arama tercihi kapalı başlar. Arama durumu ayrı sayılır; eski, eksik ve tutarsız yanıtlar doğrulanmış sayılmaz.

0.13.0’da ayarlar şema 7’ye geçer; mevcut arama seçimi korunur. Bilgi paneli maskesinin sahiplendiği alanlarda arama maskesi alanları veya kontrolleri yeniden açmaz. Panel aramaya dönüştüğünde bağımsız arama tercihi uygulanır.

Bu bir görsel maskelemedir; DOM içeriği silinmez. Tarayıcının kendi Ctrl+F penceresi, işletim sistemi/IME önerileri ve tanınmayan WhatsApp yüzeyleri bu özelliğin garantisi değildir. Tam Sunum kilidi ve onaylı mesaj önceliklidir. Ekran paylaşımında tam kilit kullanılmalıdır.

Seçici örnekleri: [genel arama alanı](https://greasyfork.org/en/scripts/587557-whatsapp-web-plus/code), [sağ arama paneli](https://greasyfork.org/cs/scripts/585035-whatsapp-web-right-drawer-fix-search-messages/code). Bunlar WhatsApp’ın resmî arayüz sözleşmesi değildir; canlı kabulün yerini tutmaz.

## Doğrulama ve canlı deneme

0.12.0 için 175 Node testi ve toplam 244 sentetik Chrome kontrolü geçti. Aramaya ait 42 kontrol; gerçek klavye/fare girişi, temizleme, sonuç seçimi, kaydırma, input/contenteditable varyantları, yeni/sanal sonuçlar, gecikmeli panel, araç ipuçları, yeniden yükleme, bağımsız maskeler ve tam kilit önceliğini kapsar. Yapay içerik ve taklit uzantı API’si kullanılır; gerçek WhatsApp DOM’u ve uzantı mesaj taşıması canlı denemede doğrulanmalıdır.

Kullanıcı sonraki canlı denemesinde arama maskesinde sorun gözlemlemediğini bildirdi; bu bildirim aşağıdaki tüm maddelerin ayrı ayrı doğrulandığı anlamına gelmez.

1. Perde’yi Chrome uzantılar sayfasından yeniden yükleyin ve bütün WhatsApp sekmelerini yenileyin. Sunum kilidini açık onayla kaldırın.
2. Önce yalnızca **Arama metni ve sonuçları** kutusunu açın. Normal liste değişmemeli. Genel aramaya odaklanıp deneme metni yazın: sorgu, isim, fotoğraf ve önizlemeler görünmemeli.
3. Sonuç seçme, sorguyu seçip değiştirme, temizleme/geri dönme ve sonuç listesini kaydırmayı deneyin. Normal listeye dönünce diğer maske seçimleri geçerli olmalı.
4. Kişi ve grup sohbetinde konuşma içi arama açın. Sorgu ve sonuçlar gizli kalmalı; tanınan sonuç seçimi ve kapatma çalışmalı. Yeni sonuçların yüklenmesini ve sonuç bulunmamasını da deneyin.
5. Liste/başlık/mesaj maskeleriyle birlikte, sohbet değişiminde ve sayfa yenilemede deneyin. Ortak alan arama maskesini kapatmalı; Özel’e dönünce seçiminiz geri gelmeli.
6. **Günlük durumu denetle** altındaki Arama sonucunu kontrol edin. Uyarı varsa yalnızca uyarı metnini paylaşın; özel sorgu veya sohbet içeriğini göndermeniz gerekmez.
