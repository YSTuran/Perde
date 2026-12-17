# Günlük gizlilik — liste ve açık konuşma prototipi (0.15.0)

0.15.0 menüsünde profiller **Gizlilik**, kısa kontrol **Denetle**, tam alan raporu **Ayrıntılar / Yardım ve tanı** bölümündedir. Maskeler **Maskeleri düzenle** altında açılır. [Sekmeli menü kullanımı](popup-menu.md).

Bu aşama WhatsApp Web'in sohbet listesindeki kişi/grup adını, avatarı ve son mesaj önizlemesini; açık konuşmanın başlığındaki isim/alt bilgi ve profil fotoğrafını kapsar. Bu bir görsel maskelemedir; içerik WhatsApp'ın DOM'unda kalır. Mesaj metinleri artık ayrı bir seçenekle maskelenir; kapsamı ve denemesi [mesaj maskesi](message-privacy.md) belgesindedir. Medya için ayrı [medya maskesi](media-privacy.md) seçeneği vardır. Yazma alanı için bağımsız [taslak maskesi](composer-privacy.md) vardır. [Arama maskesi](search-privacy.md) genel aramayı ve konuşma içi aramayı kapsar. Açılan kişi/grup bilgi panelleri ve ilgili pencereler için bağımsız [bilgi paneli maskesi](panel-privacy.md) vardır. Durumlar, bildirimler, ses ve tanınmayan yüzeyler kapsam garantisine dahil değildir. Ekran paylaşımı için tam **Sunum kilidi** kullanılmalıdır.

## Profiller

| Profil | Davranış |
| --- | --- |
| Kapalı | Günlük maskeler uygulanmaz; sunum kilidi bağımsızdır. Varsayılan budur. |
| Ortak alan — liste, başlık ve medya | Liste/başlıktaki beş maske ve medya açılır; normal metin mesajları, yazma, arama ve bilgi panelleri görünür kalır. |
| Özel — seçili alanlar | Listedeki üç, başlıktaki iki, mesaj metni, medya, yazma alanı, arama ve bilgi paneli maskesi bağımsız seçilir. |
| Yoğun gizlilik — tüm günlük maskeler | On maskeyi birlikte açar: liste, başlık, mesaj, medya, yazma, arama ve bilgi panelleri. Özel tercihlerini silmez. |

Bir maske kutusunu değiştirmek ekrandaki seçimlerle Özel profili seçer. Yoğun gizlilikte bir kutuyu kapatmak diğer dokuzunu açık bırakır ve bu yeni Özel tercihlerini kaydeder. Profil listesinden başka bir profile geçmek son özel tercihleri silmez. Özel'de on kutu da kapalıysa günlük maskeleme kapalıdır. Fareyle üzerine gelmek maskeleri açmaz. Yalnızca başlık seçilmişse liste maskelenmez ve listenin tanınması gerekmez.

0.7.x–0.12.x ayarları şema 7'ye yerinde taşınır. Profil ve mevcut özel tercihler korunur; yeni özel bilgi paneli tercihi kapalı başlar; mevcut arama seçimi korunur. Ortak alan ön ayarı medyayı da içerir. Eski şemalarda bulunmayan diğer özel tercihler kapalıdır. Geçiş ve profil yazmaları aynı sırada işlenir; depolama hatası tercihleri varsayılanlarla değiştirmez. Uzantıyı ve açık WhatsApp sekmelerini yenileyin; eski v1/v2/v3/v4/v5/v6 yanıtlar yeni korumayı doğrulayamaz.

Tam sunum kilidi ve onaylı mesaj bu ayarlardan önceliklidir. Günlük profil değiştirmek sunum kilidini açmaz, onaylı metni kaldırmaz veya toplantı ayarını değiştirmez. Kullanıcı sunum kilidini açtığında seçili günlük profil uygulanmaya devam eder. Paylaşım bitişinde onaylı metnin kaldırılıp boş sunum perdesine dönmesi önceki davranışı korur.

Arama etkinken normal listenin yerini alan bölge arama maskesiyle bütünüyle kapatılır. Bu sırada liste durumu `covered` olur; olmayan normal liste satırları sayılmaz. Arama bittiğinde seçili liste maskeleri yeniden değerlendirilir.

## Yoğun gizlilik (0.14.0)

Bu profil mevcut maskeleri birlikte etkinleştirir; ayrı bir maskeleme motoru eklemez. Profili menüden seçerek Özel → Yoğun gizlilik → Ortak alan/Kapalı → Özel geçişleri yapmak önceki Özel seçimlerini korur. Yoğun profil sayfa yenilendiğinde ve yeni WhatsApp sekmesinde de uygulanır.

Ayar yapısı değişmediği için şema 7 korunmuştur. Eski kurulumlar kendiliğinden Yoğun gizliliğe geçirilmez. Güncellemeden sonra uzantıyı ve WhatsApp sekmelerini yenileyin; eski içerik betiği bu yeni profili doğrulayamaz. Maskeler görseldir; DOM içeriği silinmez. Desteklenmeyen WhatsApp yüzeyleri, ses ve işletim sistemi bildirimleri bu profilin kapsam garantisinde değildir. Ekran paylaşımı için tam Sunum kilidi kullanılmalıdır.

Canlı deneme:

1. Bazı kutuları açık bırakarak bir Özel profil oluşturun; ardından **Yoğun gizlilik — tüm günlük maskeler** seçin. On kutunun tamamı işaretlenmeli.
2. Liste, konuşma başlığı, mesaj/medya, yazma ve arama alanlarını kontrol edin. Açık kişi/grup panelleri ve ilgili pencereler de gizli kalmalı; tanınan kapat/geri kontrolleri çalışmalı.
3. Profil menüsünden Özel’e dönün: ilk seçimler geri gelmeli. Tekrar Yoğun gizliliğe geçip bir kutuyu kapatın: profil Özel’e geçmeli ve diğer dokuz kutu açık kalmalı.
4. Sayfayı yenileyip ikinci WhatsApp sekmesinde deneyin. **Günlük durumu denetle** her alanı ayrı saymalı; açık bilgi paneli olmaması panel doğrulandı sayılmamalı.
5. Tam Sunum kilidini uygulayıp günlük profili değiştirin: tam perde kalmalı. Kilidi onayla açınca o sırada seçili günlük profil uygulanmalı.

Bu birleşik profilin gerçek WhatsApp canlı kabulü bekleniyor.

## Doğrulama ve kurtarma

Ayarlar ve açık WhatsApp sekmelerinin yanıtları profil değişikliğinde, menü açılışında ve **Günlük durumu denetle** ile okunur. Menüdeki sayılar son denetimin sonucudur; izleyiciye gönderilen bir kareyi veya tüm WhatsApp yüzeylerini doğrulamaz.

- **Doğrulandı:** Güncel ayar revizyonu alınmıştır. Menü listeyi, başlığı, mesajı, medyayı, yazma, arama ve bilgi panellerini ayrı sayar; birinin onayı diğerinin korunduğu anlamına gelmez.
- **Kısmi:** Tanınamayan liste satırları gizlenir. Başlıkta isim ve fotoğraf tanınıp yalnızca ek öğeler tanınamazsa seçili maskeler uygulanır, tanınan düğmeler kullanılabilir kalır ve yalnızca bilinmeyen ek öğeler gizlenir. Menü bunu tam doğrulamadan ayrı, sarı kısmi durumla gösterir. İsim/fotoğraf alanı veya güvenli sınırı belirlenemiyorsa başlık bütünüyle gizlenir.
- **Açık konuşma yok:** Yalnızca tanınan karşılama işareti varsa bildirilir. Bu sekme başlık/mesaj/medya/yazma alanı doğrulanan sekme sayısına eklenmez.
- **Açık bilgi paneli yok:** Bilgi paneli maskesi seçili olsa da açık tanınan panel yoktur; bu sekme panel doğrulama sayısına eklenmez. Panel kapalı kalıp bazı kapat/geri kontrolleri tanınamazsa kısmi durum gösterilir.
- **Liste tanınamadı:** Liste bulunamazsa, uygun satır yoksa veya destek sınırı aşılırsa bütün sayfa opak uyarı perdesiyle kapatılır. Sayfa etkileşimi de engellenir.
- **Başlık konumu bulunamadı:** Konuşma kökü/başlık bulunamazsa ve tanınan karşılama ekranı da yoksa sayfa kapatılır. Yeni bir karşılama tasarımı bu prototipte bu sonuca yol açabilir.
- **Yanıt alınamadı:** Sekme atılmış, betiği eski, revizyonu farklı veya yanıtı zaman aşımına uğramış olabilir. Başarılı koruma sayılmaz; WhatsApp sekmesini yenileyin.
- **Ayar okunamadı:** Günlük ayar doğrulanana kadar başlangıç perdesi korunur. Bozuk ayar, sonraki DOM değişikliği nedeniyle kendiliğinden açılmaz.

Tanınmayan arayüzde menüden **Günlük profili kapat** ile günlük korumadan çıkılabilir. Bu işlem aktif sunum kilidini açmaz. Boş liste, giriş/QR ekranı veya liste yerine başka bir görünüm de bu prototipte “liste tanınamadı” sonucuna gidebilir.

## Hata tanısı (0.14.1)

Kullanıcı hazır profillerde ve daha sonra yalnızca medya seçiliyken de yeşil doğrulama perdesi gördüğünü bildirdi. Aynı perde farklı nedenlerle açılabilir. Liste sınırı aşıldığında ortak hata işleyicisinin alan durumlarını tutarsızlaştırıp raporun reddedilmesine yol açtığı sentetik testte yeniden üretildi; bu, kullanıcının canlı hatasının mutlaka liste sınırı olduğu anlamına gelmez.

Menü artık **Tanı [kod]** satırı gösterir. `connection` bağlantı reddi/kopması, `timeout` 1,5 saniyelik yanıt süresinin aşılması, `version` ve `revision` sürüm/ayar uyumsuzluğu, `reply` beklenen cevabın alınamaması, `status` tutarsız alan raporu, `pending` henüz tamamlanmamış doğrulama, `discarded` askıya alınmış sekme demektir. `list-limit` liste denetiminin 2.000 kapsayıcı sınırıdır. `list/header/messages/media/composer/search/info/coordinator` beklenmeyen hatanın çıktığı denetimi belirtir. Normal “alan bulunamadı” sonucu kendi alan uyarısıyla gösterilmeye devam eder.

Kodlar son denetimden üretilir; başarılı denetimde eski tanı kalkar. Hata mesajı, yığın izi, kişi adı, URL veya sohbet içeriği aktarılmaz ve tanı kalıcı depolamaya yazılmaz. Eski sekmelerde ek neden kodu bulunmayabilir; güncelleme sonrası uzantıyı ve WhatsApp sekmelerini yenileyin. Sorunu tekrar oluşturup **Günlük durumu denetle** üzerindeki yeni uyarıyı paylaşın. Bu ekleme canlı hatanın düzeltildiği veya korumanın doğrulandığı anlamına gelmez.

## Sohbet kapalıyken karşılama ekranı (0.14.2)

11 Aralık'ta kullanıcı sorunun sohbet kapalıyken oluştuğunu, sohbet açıkken aynı maskelerin çalıştığını iki ekran görüntüsüyle bildirdi. Ortak karşılama kontrolü yalnızca eski intro logosunu tanıyordu. Yeni Windows indirme kartı bu işaretleri taşımadığında başlık, mesaj, medya ve yazma denetimleri olmayan alanları `pending` sayıyor ve tam doğrulama perdesini açıyordu. Bu yol sentetik tarayıcıda düzeltme öncesinde yeniden üretildi.

Tanıma küçük bir ortak `daily-welcome.ts` modülüne taşındı. Eski işaretlere ek olarak sohbet kökü/mesaj işaretleri yokken, listenin dışındaki Türkçe veya İngilizce Windows indirme başlığı ve yakınındaki İndir/Download kontrolü birlikte aranır. Gizli kartlar, liste içindeki aynı yazılar veya diyaloglar kanıt sayılmaz. Yalnızca `#main` bulunmaması yeterli değildir; bilinmeyen yapı kapalı kalır. Tarama sınırlıdır ve başlangıç perdesinin uyguladığı `visibility:hidden` durumuyla kilitlenmez.

Tanınan karşılama ekranında konuşma alanları `absent` olur; olmayan alanlar doğrulandı sayılmaz. Liste ve genel arama maskeleri kendi kontrollerine devam eder. Sohbet açılınca mevcut CSS ilk anda seçili içeriği gizler, gözlemci yeni konuşmayı denetler. Sohbet kapanınca karşılama durumu yeniden tanınır. Sunum kilidinin önceliği değişmez. Yalnızca sabit uygulama yazıları yerel olarak karşılaştırılır; hiçbir DOM metni rapora veya depolamaya eklenmez.

Canlı DOM bağlantısı olmadan, kullanıcının görselindeki sabit arayüz yazılarıyla sentetik bir düzen kuruldu; kişisel sohbetler testlere alınmadı. Gerçek WhatsApp kabulü için uzantıyı ve WhatsApp sekmesini yenileyin. Sohbet kapalıyken Ortak alan/Yoğun gizlilik ve tek tek mesaj, medya, yazma seçeneklerini deneyin. Ardından sohbet açıp kapatın ve aynı profille sayfayı yenileyin. Karşılama ekranı kullanılabilir kalmalı, liste maskeleri sürmeli, menü açık konuşma olmadığını belirtmeli. Farklı dil veya yeni bir karşılama düzeni ayrıca uyumluluk çalışması gerektirebilir.

## DOM uyumluluğu

Bu sürüm `#pane-side` altında `role=row`, `role=listitem` veya `data-testid=list-item-…` ile işaretlenmiş satırları arar. Her satırda tek `cell-frame-title` gerekir. Son mesaj için `cell-frame-secondary`, yardımcı ad için `cell-frame-label` kullanılır. Avatar, açık `cell-frame-avatar` alanından veya adın solundaki 20–100 piksel boyutlu resim/varsayılan avatar simgesinden belirlenir. Belirsiz satır, gereken alanın eksik olması veya satırın tamamındaki yerel araç ipucu, satırın gizlenmesine neden olur.

Yeni satırlar önce CSS ile gizlenir; MutationObserver onları sınıflandırır. Satırın yeniden kullanılması ve listenin değiştirilmesi yeniden denetlenir. Yalnızca uzantının kendi `data-perde-…` işaretleri değiştirilir; adlar, metinler, resim adresleri ve WhatsApp olay işleyicileri değiştirilmez. Kapalı profilde liste gözlemcisi durur ve işaretler temizlenir. Bir belgede en fazla 250 aday satır desteklenir; üstü güvenli biçimde kapatılır.

0.7.1 ayrıca aday satırlar dışında kalan liste dallarını da denetler. Satır rolü kaybolursa veya hiçbir tanıma işareti bulunmayan yeni içerik eklenirse bu alan gizli kalır ve kısmi koruma bildirilir. Liste kabukları içindeki doğrulanmış satırlar görünür ve tıklanabilir kalır. Yapı denetimi 2000 kapsayıcıyla sınırlıdır; sınır aşılırsa tüm sayfa kapatılır. Metinlerin yalnızca varlığı yerel sınıflandırmada kullanılır; içerik rapora veya depolamaya taşınmaz. Ek regresyon testleri [P1 düzeltmeleri](p1-fixes.md) belgesindedir.

Bu işaretler WhatsApp'ın resmî API sözleşmesi değildir. Seçiciler için açık kaynak [WhatsBlur DOM tagger](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/dom-tagger.js) ve [stil dosyası](https://github.com/ErAnmolgurjar/WhatsBlur/blob/main/styles.css) uyumluluk referansı olarak incelendi; buradan yapılan çıkarım canlı WhatsApp doğrulaması sayılmaz. Farklı bir WhatsApp sürümünde yeni alanlar veya farklı işaretlenmiş satırlar olabilir. Menüdeki DOM onayı sadece bu tanıma kurallarının sonucudur.

Başlık için `#main > header` ve tek `conversation-info-header-chat-title` aranır. Bu işaret yoksa simgeli bir araç düğmesi olmayan, tek bir dolu `span[title]` alternatif olarak kullanılır; belirsiz sonuç kabul edilmez. Fotoğraf ile ismin ortak üst öğesi bulunur ve alanlar ayrı dallara ayrılır. İsmin bulunduğu dalın tamamı maskelenir; böylece grup üyeleri ve çevrimiçi/yazıyor gibi alt bilgiler de kapalı kalır. Avatar, kimlik dalı dışında ve ismin solunda bulunan 20–100 piksellik resim/varsayılan avatar simgesinin dalıdır. İç içe nötr sarmalayıcılar ve boş yer tutucular desteklenir. İsmi saran kişi bilgisi düğmesi kabul edilir. Diğer dallarda simgeli düğmeler tek tek doğrulanır. Tanınmayan ek düğme, medya veya yardımcı yazı yalnızca kendi alanında gizli kalır; bu durum headerPhase=partial olarak bildirilir. Yinelenen isim alanı, eksik avatar, alanların ayrılamaması veya başlığın tamamındaki araç ipucu ise başlığı bütünüyle gizler. İsim maskesi açık, fotoğraf maskesi kapalıyken fotoğrafın araç ipucunda isim bulunma ihtimali de tanınmayan yapı sayılır.

Gerçek alan ve alt öğeleri görünmezdir; yalnızca boş, opak bir yer tutucu çizilir. Bu alanlar klavye odağı veya fareyle açılmaz. Seçimler kapatıldığında uzantının işaretleri temizlenir; WhatsApp'ın isim, başlık, resim adresi ve olay işleyicileri korunur. Başlıkta en fazla 320 alt öğe, 12 doğrudan dal ve 12 sarmalayıcı derinliği desteklenir. Mesaj gövdesindeki değişiklikler başlığı yeniden taratmaz; başlık değişimleri mikro görevde birleştirilir. Yeni başlık ve bilinmeyen dallar CSS ile sınıflandırılmadan gizlenir.

Başlık seçicileri için [açık kaynak başlık referansı](https://github.com/arzumy/whatsapp-privacy-extension), [isim alanı referansı](https://enesosmanoglu.github.io/whatsapp_py/reference/css/) ve [karşılama işareti kaydı](https://github.com/wwebjs/whatsapp-web.js/issues/2427) incelendi. Bunlar güncel WhatsApp için resmî sözleşme veya canlı kabul kanıtı değildir.

Kullanıcı 0.7.2 sonrası canlı kontrollerinde sorun bildirmedi. 8 Aralık 2026'daki başlık geliştirmesinde canlı arayüz araçları eski çalışma dizini nedeniyle bağlanamadı. Bu geliştirmede gerçek hesap açılmadı ve kişisel sohbetler okunmadı. Kullanıcı 0.8.2 sonrası başlık maskelerinin çalıştığını bildirdi. Kullanıcı 0.9.0 mesaj maskesinin de düzgün çalıştığını bildirdi. Kullanıcı 0.10.0 medya maskesini de sorunsuz denediğini bildirdi. Kullanıcı 0.11.0 yazma alanını da sorunsuz denediğini bildirdi. Kullanıcı 0.12.0 arama maskesinde de sorun gözlemlemediğini bildirdi. 0.13.0 bilgi paneli maskesinin canlı kabulü bekliyor.

## Saklama ve yetki

Yeni izin eklenmez. Yalnızca `chrome.storage.local` içindeki `perde.daily.settings.v1` anahtarında şema 7, revizyon, profil ve on özel maske tercihi tutulur. Anahtar adı geçiş için korunmuştur. Sekmelere bu tercihler gönderilir; geri gelen v7 rapor yalnızca revizyon, durum, liste/başlık/mesaj/medya/yazma/arama/bilgi paneli durumları ve satır sayılarını içerir. Sınıflandırmada metinlerin yalnızca varlığı denetlenir; isim, mesaj ve avatar adresi kaydedilmez, loglanmaz veya ağa gönderilmez.

Profil değişikliği yalnızca eklenti arayüzünden yapılabilir. Doğrulanmış ana WhatsApp belgesi ayarları okuyabilir. Değişiklikler sıraya alınır; eski revizyon yeni maskeleri açamaz. Günlük ayar kuyruğu tam sunum kilidinin kuyruğundan bağımsızdır; yavaş günlük sekme denetimi toplantı kilidini bekletmez.

## Otomatik doğrulama

```powershell
npm test
node tests/daily.browser.mjs
node tests/header.browser.mjs
node tests/messages.browser.mjs
node tests/media.browser.mjs
node tests/composer.browser.mjs
node tests/search.browser.mjs
node tests/panels.browser.mjs
node tests/intensive.browser.mjs
node tests/daily-diagnostics.browser.mjs
node tests/welcome.browser.mjs
node tests/menu.browser.mjs
node tests/p1.browser.mjs
```

İkinci komut Node.js 22+ ve Chrome gerektirir. Windows'ta varsayılan Chrome konumu kullanılır; farklı bir kurulumda `PERDE_CHROME_PATH` tanımlanabilir. Test kendi geçici Chrome profilini açıp kapatır, kullanıcı profiline bağlanmaz. Yalnızca localhost üzerinde yapay sohbetler ve taklit uzantı mesajları kullanılır. Ekran görüntüleri çıktıda verilen geçici klasörde kalır.

- 185 otomatik test: mevcut kilit/toplantı/onaylı metin ve P1/P2 testleri; şema geçişi, eşzamanlı profil değişiklikleri, tercih koruma, yazma hatası, eski/tutarsız bölge onaylarının reddi ve bağımsız doğrulama.
- 22 sentetik Chrome kontrolü: üç maske, bağımsız seçim, iç içe satırlar, belirsiz/bozuk satırlar, anlık ekleme ve yeniden kullanım, listenin değişmesi, bozuk ayar, eski revizyon, tam kilit/onaylı metin önceliği, popup işlemleri ve dar görünüm.
- 45 başlık Chrome kontrolü: kişi/grup, alt bilgi, ayrı tercihler, klavye odağı, araç ipuçları, başlık değişimi, eksik/belirsiz alanlar, karşılama ekranı, ilk yükleme/yenileme, gözlemci sınırı, tam kilit önceliği ve menü. Ayrıca test işareti olmayan isim, iç içe yerleşim ve kişi bilgisi düğmesi ile her iki maskenin ayrı/birlikte çalışması sınanır.
- 39 mesaj Chrome kontrolü: bağımsız maske, gelen/giden mesajlar, alıntı/gönderen/bağlantı, yeni mesaj ve sanal satır değişimi, kaydırma, kayıtlı ayarla ilk yükleme/yenileme, güvenli geri dönüş ve popup.
- 43 medya Chrome kontrolü: bağımsız seçim, fotoğraf/video/GIF/çıkartma/dosya/ses kartları, açıklamalar, arka plan medyası, kaydırma, yeni ve yeniden kullanılan öğeler, görüntüleyici kapatma, üst katman/tam ekran, eski şema ve menü.
- 33 yazma alanı Chrome kontrolü: gerçek klavye/fare girişi, silme, zengin içerik ekleme, gönderme, taslak geri yükleme, sohbet değişimi, bağımsız seçenekler, yapı değişiklikleri, tam kilit, odak ve gözlemci yükü.
- 42 arama Chrome kontrolü: genel/konuşma içi sorgu, sonuçların tamamı, temizleme, seçim, kaydırma, gecikmeli panel, yenileme, sanal satır konumu, araç ipuçları, bağımsız maske geçişleri, tam kilit ve gözlemci yükü.
- 37 bilgi paneli Chrome kontrolü: kişi/grup içeriği, bağımsız profil penceresi, sonradan gelen üyeler, modal/popover, güvenli kapat/geri, araç ipuçları, arama/medya geçişi, tam perde önceliği, eski tercihlerin korunması ve gözlemci yükü.
- 26 Yoğun gizlilik Chrome kontrolü: tüm alanların birlikte maskelenmesi, yeni içerik, arama/liste geçişi, bilgi paneli/modal, tam kilit önceliği, Özel tercihlerin korunması, tek kutu değişimi, dar popup, eksik bölge, eski yanıt ve yenileme.
- 11 tanı Chrome kontrolü: gerçek içerik raporunun worker doğrulamasına verilmesi, altı modülde hata enjeksiyonu, gerçek liste sınırı, normal medya yokluğu, kurtarma ve popup tanı metni.
- 49 karşılama Chrome kontrolü: yeni indirme kartı, hazır/tekil maskeler, olmayan alanların ayrı sayılması, liste koruması, sohbet açma/kapatma, ilk yükleme/yenileme, sahte/gizli/eksik işaretlerin reddi, menü ve tam kilit önceliği.
- 20 P1 Chrome kontrolü: üst katman/modal/tam ekran, rolünü kaybeden satırlar ve geri-ileri önbelleği.
- 40 menü Chrome kontrolü: sekmeler/klavye, sabit kilit, profil özetleri, taslak/önizleme, uyarı bağlantıları, platform izinleri, ölçümler ve dar/kısa pencere yerleşimi.
- Gerçek WhatsApp DOM'u, gerçek uzantı mesaj taşıması ve canlı toplantı akışı bu sentetik tarayıcı testinin kapsamı dışındadır.

## Canlı kabul adımları

1. Uzantıyı Chrome uzantılar sayfasından yeniden yükleyin; açık WhatsApp sekmelerini yenileyin. Sunum kilidi açıksa açık onayla kaldırın.
2. Bir kişi sohbeti açıp **Günlük gizlilik → Ortak alan** seçin. Liste adları/avatarları/önizlemeleri ve konuşma başlığındaki isim/alt bilgi/fotoğraf gizlenmeli. Normal metin mesajları görünür kalmalı; medya içeren mesajlar kapanmalı. Üzerine gelince maskeler açılmamalı.
3. Liste ve başlıktaki beş maskeyi tek tek kapatıp açın. Menü Özel'e geçmeli. Özellikle üç liste seçeneğini kapatıp yalnızca başlık ismini, sonra yalnızca başlık fotoğrafını deneyin. Grup sohbetine geçip grup adı/üye alt bilgisini kontrol edin. Maskeli kimlik alanı Tab ile odaklanmamalı.
4. Özel'den Ortak alan'a, Kapalı'ya, sonra yeniden Özel'e geçin. Son özel seçimler korunmalı.
5. Listeyi kaydırın, yeni mesaj aldırın, sohbet sırasını değiştirin. Sonradan gelen satırları da kontrol edin.
6. İkinci WhatsApp sekmesi açın ve sekmeleri yenileyin. Profil korunmalı; **Günlük durumu denetle** liste ve başlığı ayrı göstermeli. Sohbet kapalı karşılama ekranında başlık/mesaj alanı doğrulandı denmemeli; tanınan karşılama ekranında açık konuşma yok bilgisi görünmeli.
7. Günlük profil açıkken sunum kilidini uygulayın, günlük profili değiştirin. Tam perde kalmalı. Kilidi onayla açınca güncel günlük maskeler görünmeli. Meet/Zoom/Teams katılım kilidini de aynı şekilde deneyin.
8. Onaylı metin gösterirken günlük profil değiştirin. Metin gösterimi korunmalı; paylaşım bitişi yine boş perdeye dönmeli.
9. Sarı uyarı veya tüm satırların kaybolması olursa günlük profili kapatın ve görünen durum metnini bildirin. Kişisel sohbet içeriği paylaşmak gerekmez.

## 0.8.1 başlık uyumluluğu düzeltmesi

9 Aralık 2026'da kullanıcı kişi/grup ve kanal/topluluk denemelerinde başlığın tamamen gizlendiğini bildirdi. Canlı DOM bağlantısı yine kurulamadığından kullanıcının tam olarak hangi tanıma adımına takıldığı doğrulanamadı. Tek test işaretine ve doğrudan kardeş alanlara bağlı kurallar genişletildi; uyumlu alternatifler sentetik Chrome senaryolarıyla doğrulandı. Bu, kanal/topluluk ekranlarının tamamı için destek garantisi değildir.

Uyarı, tanınamayan bölgeyi belirten sabit neden kodundan üretilir: başlık konumu, yapı sınırı, araç ipucu, isim, fotoğraf, alan ayrımı veya diğer öğeler. Genel kısmi koruma uyarısı aynı başlık hatasını tekrar etmez. DOM metni, isim, fotoğraf adresi veya kişisel veri tanı raporuna eklenmez; bilinmeyen neden değerleri worker tarafından aktarılmaz.

Güncellemeden sonra uzantıyı yeniden yükleyip WhatsApp sekmelerini yenileyin. Normal kişi ve grup sohbetlerinde isim/fotoğrafı ayrı ayrı ve birlikte deneyin. Uyarı sürerse yeni neden cümlesi yeterlidir; kişisel sohbet içeriği paylaşmayın.

## 0.8.2 ek öğelerin ayrı doğrulanması

Kullanıcının devam eden hatası controls nedenine daraltıldı: isim ve fotoğraf bulunmasına rağmen, diğer başlık öğelerinden biri tanınamayınca tüm doğrulama iptal ediliyordu. Bu sürüm ek öğeleri ayrı değerlendirir. Bir araç grubundaki bilinmeyen öğe, aynı gruptaki tanınan düğmelerin veya seçili isim/fotoğraf maskelerinin uygulanmasını engellemez. Bilinmeyen düğmeler görünmez ve klavyeyle odaklanamaz. Günlük profil kapatıldığında özgün görünüm geri gelir.

Kısmi başlıklar headerPartialTabs ile sayılır; headerVerifiedTabs veya tam doğrulanan sekme sayısına eklenmez. Popup, seçili maskelerin uygulandığını ve ek öğelerin gizli tutulduğunu belirtir. Tam sunum kilidi önceliğini korur. 158 otomatik test ve 85 sentetik Chrome kontrolü geçti. Gerçek WhatsApp'ta tanınmayan öğenin tam yapısı henüz gözlenmedi; bu değişikliğin canlı kabulü yeniden denenmelidir.

## G06 canlı bildirim denemesi

Yoğun gizlilikte gelen mesaj sol listedeki sohbet satırını güncelledi. Kullanıcı bu geçiş sırasında gönderen adını ve mesaj metnini görmedi. Normal sunum perdesi ve onaylı mesaj görünümüyle yapılan iki ayrı denemede de perde yerinde kaldı ve gelen mesaj sayfada görünmedi.

Kullanıcı yeni mesajı Chrome sekmesinde beliren **1** sayısından fark etti. Perde, WhatsApp Web sayfasını maskeler. Sekmedeki okunmamış göstergesi görünür kalabilir.
