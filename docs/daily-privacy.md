# Günlük gizlilik — liste ve konuşma başlığı prototipi (0.8.0)

Bu aşama WhatsApp Web'in sohbet listesindeki kişi/grup adını, avatarı ve son mesaj önizlemesini; açık konuşmanın başlığındaki isim/alt bilgi ve profil fotoğrafını kapsar. Bu bir görsel maskelemedir; içerik WhatsApp'ın DOM'unda kalır. Mesaj içeriği, medya, arama sonuçları, açılan kişi/grup bilgi panelleri, durumlar, bildirimler ve ses kapsama dahil değildir. Ekran paylaşımı için tam **Sunum kilidi** kullanılmalıdır.

## Profiller

| Profil | Davranış |
| --- | --- |
| Kapalı | Günlük maskeler uygulanmaz; sunum kilidi bağımsızdır. Varsayılan budur. |
| Ortak alan — liste ve başlık | Beş maske birlikte açılır. |
| Özel — seçili alanlar | Listedeki üç ve başlıktaki iki maske birbirinden bağımsız seçilir. |
| Yoğun gizlilik | Menüde pasiftir. Diğer yüzeyler tamamlanmadan tam kapsam izlenimi vermemek için etkinleştirilemez. |

Bir maske kutusunu değiştirmek Özel profili seçer. Profil listesinden başka bir profile geçmek son özel tercihleri silmez. Özel'de beş kutu da kapalıysa günlük maskeleme kapalıdır. Fareyle üzerine gelmek maskeleri açmaz. Yalnızca başlık seçilmişse liste maskelenmez ve listenin tanınması gerekmez.

0.7.x ayarları şema 2'ye yerinde taşınır. Profil ve üç eski özel tercih korunur; yeni özel başlık tercihleri kapalı başlar. Ortak alan ön ayarı artık başlığı da kapsar. Geçiş ve profil yazmaları aynı sırada işlenir; geçiş sırasında depolama hatası tercihleri varsayılanlarla değiştirmez. Güncellemeden sonra uzantıyı ve açık WhatsApp sekmelerini yenileyin; eski içerik betiğinin v1 yanıtı yeni başlık korumasını doğrulayamaz.

Tam sunum kilidi ve onaylı mesaj bu ayarlardan önceliklidir. Günlük profil değiştirmek sunum kilidini açmaz, onaylı metni kaldırmaz veya toplantı ayarını değiştirmez. Kullanıcı sunum kilidini açtığında seçili günlük profil uygulanmaya devam eder. Paylaşım bitişinde onaylı metnin kaldırılıp boş sunum perdesine dönmesi önceki davranışı korur.

## Doğrulama ve kurtarma

Ayarlar ve açık WhatsApp sekmelerinin yanıtları profil değişikliğinde, menü açılışında ve **Günlük durumu denetle** ile okunur. Menüdeki sayılar son denetimin sonucudur; izleyiciye gönderilen bir kareyi veya tüm WhatsApp yüzeylerini doğrulamaz.

- **Doğrulandı:** Güncel ayar revizyonu alınmıştır. Menü listeyi ve başlığı ayrı sayar; birinin onayı diğerinin korunduğu anlamına gelmez.
- **Kısmi:** Tanınamayan liste satırları veya başlığın tamamı gizlenir. Uyarı gösterilir; tanınan alanlar kullanılabilir.
- **Açık konuşma yok:** Yalnızca tanınan karşılama işareti varsa bildirilir. Bu sekme başlığı doğrulanan sekme sayısına eklenmez.
- **Liste tanınamadı:** Liste bulunamazsa, uygun satır yoksa veya destek sınırı aşılırsa bütün sayfa opak uyarı perdesiyle kapatılır. Sayfa etkileşimi de engellenir.
- **Başlık konumu bulunamadı:** Konuşma kökü/başlık bulunamazsa ve tanınan karşılama ekranı da yoksa sayfa kapatılır. Yeni bir karşılama tasarımı bu prototipte bu sonuca yol açabilir.
- **Yanıt alınamadı:** Sekme atılmış, betiği eski, revizyonu farklı veya yanıtı zaman aşımına uğramış olabilir. Başarılı koruma sayılmaz; WhatsApp sekmesini yenileyin.
- **Ayar okunamadı:** Günlük ayar doğrulanana kadar başlangıç perdesi korunur. Bozuk ayar, sonraki DOM değişikliği nedeniyle kendiliğinden açılmaz.

Tanınmayan arayüzde menüden **Günlük profili kapat** ile günlük korumadan çıkılabilir. Bu işlem aktif sunum kilidini açmaz. Boş liste, giriş/QR ekranı veya liste yerine başka bir görünüm de bu prototipte “liste tanınamadı” sonucuna gidebilir.

## DOM uyumluluğu

Bu sürüm `#pane-side` altında `role=row`, `role=listitem` veya `data-testid=list-item-…` ile işaretlenmiş satırları arar. Her satırda tek `cell-frame-title` gerekir. Son mesaj için `cell-frame-secondary`, yardımcı ad için `cell-frame-label` kullanılır. Avatar, açık `cell-frame-avatar` alanından veya adın solundaki 20–100 piksel boyutlu resim/varsayılan avatar simgesinden belirlenir. Belirsiz satır, gereken alanın eksik olması veya satırın tamamındaki yerel araç ipucu, satırın gizlenmesine neden olur.

Yeni satırlar önce CSS ile gizlenir; MutationObserver onları sınıflandırır. Satırın yeniden kullanılması ve listenin değiştirilmesi yeniden denetlenir. Yalnızca uzantının kendi `data-perde-…` işaretleri değiştirilir; adlar, metinler, resim adresleri ve WhatsApp olay işleyicileri değiştirilmez. Kapalı profilde liste gözlemcisi durur ve işaretler temizlenir. Bir belgede en fazla 250 aday satır desteklenir; üstü güvenli biçimde kapatılır.

0.7.1 ayrıca aday satırlar dışında kalan liste dallarını da denetler. Satır rolü kaybolursa veya hiçbir tanıma işareti bulunmayan yeni içerik eklenirse bu alan gizli kalır ve kısmi koruma bildirilir. Liste kabukları içindeki doğrulanmış satırlar görünür ve tıklanabilir kalır. Yapı denetimi 2000 kapsayıcıyla sınırlıdır; sınır aşılırsa tüm sayfa kapatılır. Metinlerin yalnızca varlığı yerel sınıflandırmada kullanılır; içerik rapora veya depolamaya taşınmaz. Ek regresyon testleri [P1 düzeltmeleri](p1-fixes.md) belgesindedir.

Bu işaretler WhatsApp'ın resmî API sözleşmesi değildir. Seçiciler için açık kaynak [WhatsBlur DOM tagger](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/dom-tagger.js) ve [stil dosyası](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/styles.css) uyumluluk referansı olarak incelendi; buradan yapılan çıkarım canlı WhatsApp doğrulaması sayılmaz. Farklı bir WhatsApp sürümünde yeni alanlar veya farklı işaretlenmiş satırlar olabilir. Menüdeki DOM onayı sadece bu tanıma kurallarının sonucudur.

Başlık için `#main > header` ve tek `conversation-info-header-chat-title` aranır. İsmin bulunduğu doğrudan başlık dalının tamamı maskelenir; böylece grup üyeleri ve çevrimiçi/yazıyor gibi alt bilgiler de kapalı kalır. Avatar, kimlik dalı dışında ve ismin solunda bulunan 20–100 piksellik resim/varsayılan avatar simgesinin dalıdır. Diğer dallarda simgeli düğmeler aranır; belirsiz alan, yinelenen başlık, eksik avatar veya başlığın tamamındaki araç ipucu başlığı gizler. İsim maskesi açık, fotoğraf maskesi kapalıyken fotoğrafın araç ipucunda isim bulunma ihtimali de tanınmayan yapı sayılır.

Gerçek alan ve alt öğeleri görünmezdir; yalnızca boş, opak bir yer tutucu çizilir. Bu alanlar klavye odağı veya fareyle açılmaz. Seçimler kapatıldığında uzantının işaretleri temizlenir; WhatsApp'ın isim, başlık, resim adresi ve olay işleyicileri korunur. Başlıkta en fazla 320 alt öğe ve 12 doğrudan dal desteklenir. Mesaj gövdesindeki değişiklikler başlığı yeniden taratmaz; başlık değişimleri mikro görevde birleştirilir. Yeni başlık ve bilinmeyen dallar CSS ile sınıflandırılmadan gizlenir.

Başlık seçicileri için [açık kaynak başlık referansı](https://github.com/arzumy/whatsapp-privacy-extension), [isim alanı referansı](https://enesosmanoglu.github.io/whatsapp_py/reference/css/) ve [karşılama işareti kaydı](https://github.com/wwebjs/whatsapp-web.js/issues/2427) incelendi. Bunlar güncel WhatsApp için resmî sözleşme veya canlı kabul kanıtı değildir.

Kullanıcı 0.7.2 sonrası canlı kontrollerinde sorun bildirmedi. 8 Aralık 2026'daki başlık geliştirmesinde canlı arayüz araçları eski çalışma dizini nedeniyle bağlanamadı. Bu geliştirmede gerçek hesap açılmadı ve kişisel sohbetler okunmadı. Başlık özelliğinin canlı kabulü bekliyor; sentetik testler onun yerine geçmez.

## Saklama ve yetki

Yeni izin eklenmez. Yalnızca `chrome.storage.local` içindeki `perde.daily.settings.v1` anahtarında şema 2, revizyon, profil ve beş özel maske tercihi tutulur. Anahtar adı geçiş için korunmuştur. Sekmelere bu tercihler gönderilir; geri gelen v2 rapor yalnızca revizyon, durum, liste/başlık durumları ve satır sayılarını içerir. Sınıflandırmada metinlerin yalnızca varlığı denetlenir; isim, mesaj ve avatar adresi kaydedilmez, loglanmaz veya ağa gönderilmez.

Profil değişikliği yalnızca eklenti arayüzünden yapılabilir. Doğrulanmış ana WhatsApp belgesi ayarları okuyabilir. Değişiklikler sıraya alınır; eski revizyon yeni maskeleri açamaz. Günlük ayar kuyruğu tam sunum kilidinin kuyruğundan bağımsızdır; yavaş günlük sekme denetimi toplantı kilidini bekletmez.

## Otomatik doğrulama

```powershell
npm test
node tests/daily.browser.mjs
node tests/header.browser.mjs
node tests/p1.browser.mjs
```

İkinci komut Node.js 22+ ve Chrome gerektirir. Windows'ta varsayılan Chrome konumu kullanılır; farklı bir kurulumda `PERDE_CHROME_PATH` tanımlanabilir. Test kendi geçici Chrome profilini açıp kapatır, kullanıcı profiline bağlanmaz. Yalnızca localhost üzerinde yapay sohbetler ve taklit uzantı mesajları kullanılır. Ekran görüntüleri çıktıda verilen geçici klasörde kalır.

- 155 otomatik test: mevcut kilit/toplantı/onaylı metin ve P1/P2 testleri; şema geçişi, eşzamanlı profil değişiklikleri, tercih koruma, yazma hatası, eski/tutarsız bölge onaylarının reddi ve bağımsız doğrulama.
- 22 sentetik Chrome kontrolü: üç maske, bağımsız seçim, iç içe satırlar, belirsiz/bozuk satırlar, anlık ekleme ve yeniden kullanım, listenin değişmesi, bozuk ayar, eski revizyon, tam kilit/onaylı metin önceliği, popup işlemleri ve dar görünüm.
- 27 başlık Chrome kontrolü: kişi/grup, alt bilgi, ayrı tercihler, klavye odağı, araç ipuçları, başlık değişimi, eksik/belirsiz alanlar, karşılama ekranı, ilk yükleme/yenileme, gözlemci sınırı, tam kilit önceliği ve menü.
- 18 P1 Chrome kontrolü: üst katman/modal/tam ekran, rolünü kaybeden satırlar ve geri-ileri önbelleği.
- Gerçek WhatsApp DOM'u, gerçek uzantı mesaj taşıması ve canlı toplantı akışı bu sentetik tarayıcı testinin kapsamı dışındadır.

## Canlı kabul adımları

1. Uzantıyı Chrome uzantılar sayfasından yeniden yükleyin; açık WhatsApp sekmelerini yenileyin. Sunum kilidi açıksa açık onayla kaldırın.
2. Bir kişi sohbeti açıp **Günlük gizlilik → Ortak alan** seçin. Liste adları/avatarları/önizlemeleri ve konuşma başlığındaki isim/alt bilgi/fotoğraf gizlenmeli. Mesaj içeriği görünür kalmalı. Üzerine gelince maskeler açılmamalı.
3. Beş maskeyi tek tek kapatıp açın. Menü Özel'e geçmeli. Özellikle üç liste seçeneğini kapatıp yalnızca başlık ismini, sonra yalnızca başlık fotoğrafını deneyin. Grup sohbetine geçip grup adı/üye alt bilgisini kontrol edin. Maskeli kimlik alanı Tab ile odaklanmamalı.
4. Özel'den Ortak alan'a, Kapalı'ya, sonra yeniden Özel'e geçin. Son özel seçimler korunmalı.
5. Listeyi kaydırın, yeni mesaj aldırın, sohbet sırasını değiştirin. Sonradan gelen satırları da kontrol edin.
6. İkinci WhatsApp sekmesi açın ve sekmeleri yenileyin. Profil korunmalı; **Günlük durumu denetle** liste ve başlığı ayrı göstermeli. Sohbet kapalı karşılama ekranında başlık doğrulandı denmemeli; tanınan karşılama ekranında açık konuşma yok bilgisi görünmeli.
7. Günlük profil açıkken sunum kilidini uygulayın, günlük profili değiştirin. Tam perde kalmalı. Kilidi onayla açınca güncel günlük maskeler görünmeli. Meet/Zoom/Teams katılım kilidini de aynı şekilde deneyin.
8. Onaylı metin gösterirken günlük profil değiştirin. Metin gösterimi korunmalı; paylaşım bitişi yine boş perdeye dönmeli.
9. Sarı uyarı veya tüm satırların kaybolması olursa günlük profili kapatın ve görünen durum metnini bildirin. Kişisel sohbet içeriği paylaşmak gerekmez.
