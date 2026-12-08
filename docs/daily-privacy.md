# Günlük gizlilik — sohbet listesi prototipi (0.7.0)

İlk aşama yalnızca WhatsApp Web'in sohbet listesindeki kişi/grup adını, avatarı ve son mesaj önizlemesini kapsar. Bu bir görsel maskelemedir; içerik WhatsApp'ın DOM'unda kalır. Açık konuşma, konuşma başlığı, medya, arama sonuçları, durumlar, bildirimler ve ses bu aşamaya dahil değildir. Ekran paylaşımı için tam **Sunum kilidi** kullanılmalıdır.

## Profiller

| Profil | Davranış |
| --- | --- |
| Kapalı | Günlük maskeler uygulanmaz; sunum kilidi bağımsızdır. Varsayılan budur. |
| Ortak alan — sohbet listesi | Üç maske birlikte açılır. |
| Özel — sohbet listesi | İsim, fotoğraf ve son mesaj maskeleri ayrı ayrı seçilir. |
| Yoğun gizlilik | Menüde pasiftir. Diğer yüzeyler tamamlanmadan tam kapsam izlenimi vermemek için etkinleştirilemez. |

Bir maske kutusunu değiştirmek Özel profili seçer. Profil listesinden başka bir profile geçmek son özel tercihleri silmez. Özel'de üç kutu da kapalıysa günlük maskeleme kapalıdır. Fareyle üzerine gelmek maskeleri açmaz.

Tam sunum kilidi ve onaylı mesaj bu ayarlardan önceliklidir. Günlük profil değiştirmek sunum kilidini açmaz, onaylı metni kaldırmaz veya toplantı ayarını değiştirmez. Kullanıcı sunum kilidini açtığında seçili günlük profil uygulanmaya devam eder. Paylaşım bitişinde onaylı metnin kaldırılıp boş sunum perdesine dönmesi önceki davranışı korur.

## Doğrulama ve kurtarma

Ayarlar ve açık WhatsApp sekmelerinin yanıtları profil değişikliğinde, menü açılışında ve **Günlük durumu denetle** ile okunur. Menüdeki sayılar son denetimin sonucudur; izleyiciye gönderilen bir kareyi veya tüm WhatsApp yüzeylerini doğrulamaz.

- **Doğrulandı:** Güncel ayar revizyonu alınmıştır; tanınan sohbet satırlarına seçili maskeler uygulanmıştır.
- **Kısmi:** Tanınan satırlarda maskeler vardır; tanınamayan satırlar tamamen gizlenir. Uyarı gösterilir.
- **Liste tanınamadı:** Liste bulunamazsa, uygun satır yoksa veya destek sınırı aşılırsa bütün sayfa opak uyarı perdesiyle kapatılır. Sayfa etkileşimi de engellenir.
- **Yanıt alınamadı:** Sekme atılmış, betiği eski, revizyonu farklı veya yanıtı zaman aşımına uğramış olabilir. Başarılı koruma sayılmaz; WhatsApp sekmesini yenileyin.
- **Ayar okunamadı:** Günlük ayar doğrulanana kadar başlangıç perdesi korunur. Bozuk ayar, sonraki DOM değişikliği nedeniyle kendiliğinden açılmaz.

Tanınmayan arayüzde menüden **Günlük profili kapat** ile günlük korumadan çıkılabilir. Bu işlem aktif sunum kilidini açmaz. Boş liste, giriş/QR ekranı veya liste yerine başka bir görünüm de bu prototipte “liste tanınamadı” sonucuna gidebilir.

## DOM uyumluluğu

Bu sürüm `#pane-side` altında `role=row`, `role=listitem` veya `data-testid=list-item-…` ile işaretlenmiş satırları arar. Her satırda tek `cell-frame-title` gerekir. Son mesaj için `cell-frame-secondary`, yardımcı ad için `cell-frame-label` kullanılır. Avatar, açık `cell-frame-avatar` alanından veya adın solundaki 20–100 piksel boyutlu resim/varsayılan avatar simgesinden belirlenir. Belirsiz satır, gereken alanın eksik olması veya satırın tamamındaki yerel araç ipucu, satırın gizlenmesine neden olur.

Yeni satırlar önce CSS ile gizlenir; MutationObserver onları sınıflandırır. Satırın yeniden kullanılması ve listenin değiştirilmesi yeniden denetlenir. Yalnızca uzantının kendi `data-perde-…` işaretleri değiştirilir; adlar, metinler, resim adresleri ve WhatsApp olay işleyicileri değiştirilmez. Kapalı profilde liste gözlemcisi durur ve işaretler temizlenir. Bir belgede en fazla 250 aday satır desteklenir; üstü güvenli biçimde kapatılır.

0.7.1 ayrıca aday satırlar dışında kalan liste dallarını da denetler. Satır rolü kaybolursa veya hiçbir tanıma işareti bulunmayan yeni içerik eklenirse bu alan gizli kalır ve kısmi koruma bildirilir. Liste kabukları içindeki doğrulanmış satırlar görünür ve tıklanabilir kalır. Yapı denetimi 2000 kapsayıcıyla sınırlıdır; sınır aşılırsa tüm sayfa kapatılır. Metinlerin yalnızca varlığı yerel sınıflandırmada kullanılır; içerik rapora veya depolamaya taşınmaz. Ek regresyon testleri [P1 düzeltmeleri](p1-fixes.md) belgesindedir.

Bu işaretler WhatsApp'ın resmî API sözleşmesi değildir. Seçiciler için açık kaynak [WhatsBlur DOM tagger](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/dom-tagger.js) ve [stil dosyası](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/styles.css) uyumluluk referansı olarak incelendi; buradan yapılan çıkarım canlı WhatsApp doğrulaması sayılmaz. Farklı bir WhatsApp sürümünde yeni alanlar veya farklı işaretlenmiş satırlar olabilir. Menüdeki DOM onayı sadece bu tanıma kurallarının sonucudur.

4 Aralık 2026 geliştirmesinde canlı arayüz aracı dizin hatası nedeniyle kullanılamadı. Gerçek hesap açılmadı ve kişisel sohbetler okunmadı. Aşağıdaki sentetik testler gerçek WhatsApp kabulünün yerine geçmez.

## Saklama ve yetki

Yeni izin eklenmez. Yalnızca `chrome.storage.local` içindeki `perde.daily.settings.v1` anahtarında sürüm, revizyon, profil ve üç özel maske tercihi tutulur. Sekmelere bu tercihler gönderilir; geri gelen rapor yalnızca revizyon, durum ve satır sayılarını içerir. İsim, mesaj içeriği ve avatar adresleri günlük özellik tarafından okunup kaydedilmez, loglanmaz veya ağa gönderilmez.

Profil değişikliği yalnızca eklenti arayüzünden yapılabilir. Doğrulanmış ana WhatsApp belgesi ayarları okuyabilir. Değişiklikler sıraya alınır; eski revizyon yeni maskeleri açamaz. Günlük ayar kuyruğu tam sunum kilidinin kuyruğundan bağımsızdır; yavaş günlük sekme denetimi toplantı kilidini bekletmez.

## Otomatik doğrulama

```powershell
npm test
node tests/daily.browser.mjs
```

İkinci komut Node.js 22+ ve Chrome gerektirir. Windows'ta varsayılan Chrome konumu kullanılır; farklı bir kurulumda `PERDE_CHROME_PATH` tanımlanabilir. Test kendi geçici Chrome profilini açıp kapatır, kullanıcı profiline bağlanmaz. Yalnızca localhost üzerinde yapay sohbetler ve taklit uzantı mesajları kullanılır. Ekran görüntüleri çıktıda verilen geçici klasörde kalır.

- 123 otomatik test: eski kilit/toplantı/onaylı metin testleri, profil geçişleri ve tercih koruma, bozuk ayar kurtarma, çok sekmeli doğrulama, zaman aşımı, sıraya alma ve worker yetki sınırı.
- 22 sentetik Chrome kontrolü: üç maske, bağımsız seçim, iç içe satırlar, belirsiz/bozuk satırlar, anlık ekleme ve yeniden kullanım, listenin değişmesi, bozuk ayar, eski revizyon, tam kilit/onaylı metin önceliği, popup işlemleri ve dar görünüm.
- Gerçek WhatsApp DOM'u, gerçek uzantı mesaj taşıması ve canlı toplantı akışı bu sentetik tarayıcı testinin kapsamı dışındadır.

## Canlı kabul adımları

1. Uzantıyı Chrome uzantılar sayfasından yeniden yükleyin; açık WhatsApp sekmelerini yenileyin. Sunum kilidi açıksa açık onayla kaldırın.
2. **Günlük gizlilik → Ortak alan** seçin. Listede adlar, avatarlar ve son mesaj önizlemeleri gizlenmeli; açık konuşma bu sürümde görünür kalmalı. Üzerine gelince maskeler açılmamalı.
3. Her maskeyi tek tek kapatıp açın. Menü Özel'e geçmeli; yalnızca seçili alanlar maskelenmeli.
4. Özel'den Ortak alan'a, Kapalı'ya, sonra yeniden Özel'e geçin. Son özel seçimler korunmalı.
5. Listeyi kaydırın, yeni mesaj aldırın, sohbet sırasını değiştirin. Sonradan gelen satırları da kontrol edin.
6. İkinci WhatsApp sekmesi açın ve sekmeleri yenileyin. Profil korunmalı; **Günlük durumu denetle** açık sekmelerin durumunu göstermeli.
7. Günlük profil açıkken sunum kilidini uygulayın, günlük profili değiştirin. Tam perde kalmalı. Kilidi onayla açınca güncel günlük maskeler görünmeli. Meet/Zoom/Teams katılım kilidini de aynı şekilde deneyin.
8. Onaylı metin gösterirken günlük profil değiştirin. Metin gösterimi korunmalı; paylaşım bitişi yine boş perdeye dönmeli.
9. Sarı uyarı veya tüm satırların kaybolması olursa günlük profili kapatın ve görünen durum metnini bildirin. Kişisel sohbet içeriği paylaşmak gerekmez.
