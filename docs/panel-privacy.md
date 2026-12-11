# Bilgi paneli maskesi (0.13.0)

**Günlük gizlilik → Bilgi panellerinde gizle → Kişi/grup bilgileri ve ilgili pencereler** bağımsız bir seçenektir. Ortak alan bunu açmaz; Özel profil seçimi saklar. 0.14.0’dan itibaren [Yoğun gizlilik](daily-privacy.md) bu maskeyi diğer günlük maskelerle birlikte açar.

Tanınan kişi/grup bilgi paneli bütünüyle opak bir yüzeyle kapanır: isim, fotoğraf, telefon, açıklama, üyeler ve paneldeki diğer içerikler görünmez. Güvenle tanınan **kapat/geri** kontrolleri özgün işlevleriyle kullanılabilir kalır. Üye seçme, düzenleme, kaydetme, silme veya gruptan ayrılma gibi işlemler yeniden açılmaz. İçeriği görmek için bağımsız maske kapatılabilir.

Panel açıkken görünen diyalog, menü, profil görüntüleyici ve tarayıcının üst katmanındaki pencereler de korunur. Bu tedbir aynı anda açılan ilgisiz bir pencereyi de gizleyebilir. Yerel Escape/otomatik kapanma davranışı korunur. Kapatma/geri kontrolü tanınmaz, birden fazla belirsiz aday bulunur veya özel bilgi içerebilecek araç ipucu varsa kontrol gizli kalır; menü **kısmi doğrulama** gösterir.

## Uygulama ve sınırlar

- Kod `src/content/daily-panels.ts`, stiller `public/content/panels.css` içindedir. Mevcut günlük gözlemci kullanılır; sıradan mesaj değişimleri panel taraması başlatmaz. Yeni izin veya bağımlılık yoktur.
- Sağ `drawer-right` alanı ile `chat-info-drawer`, `contact-info-drawer`, `group-info-drawer`, `group-participants`, `contact-card` ve `profile-picture-viewer` işaretleri tanınır. Arama olduğu olumlu biçimde belirlenen sağ panel, arama maskesine bırakılır. Diğer sağ paneller tedbirli olarak gizlenebilir.
- Tanınan başlık kimliğine/bilgi düğmesine basıldıktan sonra panel gecikirse sayfa doğrulama perdesiyle kapatılır. Panel bulununca günlük görünüm geri gelir. İşlem panel açmazsa bağımsız bilgi maskesini veya günlük profili kapatmak kurtarma yoludur.
- Önceden tanınmış panel kimlik işaretlerini kaybetse de gizli kalır. Panelin aramaya dönüşmesi, kaldırılması veya gizlenmesi yeniden değerlendirilir. Arama/medya maskeleri bilgi panelinin alanlarını yeniden açmaz; bilgi maskesi kapanınca diğer seçili maskeler uygulanır.
- Her denetimde en fazla 20 yüzeyde, yüzey başına 120 düğme ve güvenli kontrol için sınırlı ata zinciri doğrulanır. Sınır aşılırsa örtüler korunur ve tam doğrulama bildirilmez.
- Görsel maskeleme içeriği DOM’dan silmez. Sabit kontrol etiketleri ve yapı denetlenir; kişi adı, telefon, açıklama, üye içerikleri veya fotoğraf adresleri bu modülde okunmaz, kaydedilmez ve iletilmez.
- Aynı ayar anahtarında şema 7 ve on bağımsız maske tercihi tutulur. Şema 1–6 mevcut seçimleri koruyarak taşınır; bilgi paneli seçeneği kapalı başlar. V7 durum raporu bilgi panellerini ayrıca sayar; eski veya eksik yanıtlar koruma onayı değildir.
- Açık tanınan panel yoksa **açık bilgi paneli yok** gösterilir. Bu, tüm WhatsApp pencerelerinin desteklendiğini göstermez. Tam Sunum kilidi ve onaylı mesaj görünümü önceliklidir.

Seçiciler WhatsApp’ın resmî sözleşmesi değildir. [Açık kaynak seçici listesi](https://enesosmanoglu.github.io/whatsapp_py/reference/css/) ve [sağ panel kullanım örneği](https://greasyfork.org/en/scripts/585035-whatsapp-web-right-drawer-fix-search-messages) uyumluluk için incelenmiştir; canlı kabulün yerini tutmaz. Kanal/topluluk ve farklı WhatsApp sürümlerindeki tanınmayan yüzeyler ayrıca denenmelidir.

## Doğrulama

`npm run check` ve `npm test` geçti: 178 Node testi. Sekiz tarayıcı paketinde toplam 281 sentetik Chrome kontrolü geçti; bunların 37’si bilgi panellerine aittir. Panel ve modal görüntüleri görsel olarak da incelendi.

Yeni kontroller; bağımsız seçim ve şema geçişi, panel başlığı/fotoğraf/telefon/üyeler, sonradan eklenen içerik, modal/popover ve yerel kapatma, bağımsız profil görüntüleyici, belirsiz kontroller, araç ipuçları, arama/medya geçişleri, tam perde, gecikmeli panel, yenileme, tercih koruma ve gözlemci yükünü kapsar.

```powershell
npm test
node tests/panels.browser.mjs
```

Tarayıcı testleri Node.js 22+ ve ayrı geçici Chrome profili kullanır. Yapay içerik ve taklit uzantı API’siyle çalışır; gerçek WhatsApp DOM’u veya gerçek uzantı mesaj taşıması doğrulanmış sayılmaz.

## Canlı deneme

1. Chrome uzantılar sayfasından Perde’yi yeniden yükleyin, ardından açık WhatsApp sekmelerini yenileyin. Sunum kilidini açık onayla kaldırın.
2. Önce yalnızca **Kişi/grup bilgileri ve ilgili pencereler** seçeneğini açın. Bir kişinin bilgi panelini açın: başlık, fotoğraf, telefon ve açıklama görünmemeli. Tanınan kapat/geri düğmeleri çalışmalı.
3. Grup bilgi paneli ve üye listesini deneyin. Maske açılmadan önce açık bırakılmış üye/profil pencerelerini de kontrol edin. Sonradan yüklenen üyeler gizli kalmalı.
4. Paneli kapatıp sohbet içi aramaya geçin; bilgi maskesi arama panelini üstlenmemeli. Arama ve medya maskeleriyle birlikte açıp kapatmayı da deneyin. Üye arama/düzenleme alanı bilgi maskesi açıkken görünür olmamalı.
5. Özel → Ortak alan → Özel geçişi, sayfa yenileme ve ikinci WhatsApp sekmesinde seçimin korunmasını deneyin.
6. Panel/pencere açıkken Sunum kilidini uygulayın. Tam perde görünmeli, arkasındaki düğmeler kullanılamamalı. Kilidi onayla açınca günlük maske devam etmeli.
7. **Günlük durumu denetle** sonucunu kontrol edin. Uyarı varsa uyarı metni yeterlidir; kişi bilgisi veya sohbet içeriği paylaşmak gerekmez.

11 Aralık 2026: sentetik kontroller tamamlandı; bu yeni özelliğin gerçek WhatsApp canlı kabulü bekleniyor.
