# Google Meet fizibilite testi

Bu çalışma, Perde'nin Google Meet Web üzerindeki kendi ekran paylaşımı girişimini algılayıp WhatsApp Web'i mümkün olan en erken anda kilitleyebildiğini sınar. DOM yanıtı veya popup durumu, izleyiciye giden ilk karenin kanıtı değildir; ilk kare ayrı bir alıcı kaydıyla doğrulanır.

## Güvenlik davranışı

- Meet izni varsayılan olarak kapalıdır ve yalnızca kullanıcı anahtarı açınca istenir.
- `getDisplayMedia()` çağrısı yapılmadan hemen önce `capture-requested` sinyali gönderilir.
- Orijinal çağrı bekletilmez; alıcı, argümanlar, dönüş değeri ve hata davranışı korunur.
- Yalnızca geçici deneme kimliği, olay türü ve zaman bilgisi aktarılır.
- Toplantı URL'si, katılımcı, akış/cihaz kimliği, ses veya görüntü verisi aktarılmaz.
- İstek ve yakalama başlangıcı kilidi uygulayabilir.
- İptal, hata, paylaşım bitişi veya sekmenin kapanması kilidi açamaz.
- Kilidi yalnızca kullanıcı Perde popup'ından açıkça kaldırabilir.

## Hazırlık

1. `npm test` çalıştırın.
2. Chrome `chrome://extensions` sayfasında Perde'yi yeniden yükleyin; sürümün `0.7.2` olduğunu doğrulayın.
3. Mevcut **WhatsApp Web ve Meet sekmelerini yenileyin**. WhatsApp içerik betiğinin eski sürümü yeni DOM onayını göndermez ve doğrulanmamış sayılır. Sentetik konuşma verisi kullanın.
4. Perde popup'ında **Google Meet** anahtarını açıp yalnızca Meet site iznini onaylayın.
5. Meet sekmesi daha önceden açıksa popup'ın yenileme uyarısını izleyip sekmeyi yenileyin.
6. Popup'ta “Sinyal köprüsü hazır” yazısını doğrulayın. Bu yazı ilk kare testinin geçtiği anlamına gelmez.
7. İkinci cihazda veya ayrı bir katılımcıda alıcı ekran kaydını paylaşım isteğinden önce başlatın.

0.7.2'de “Sinyal köprüsü hazır” bilgisi her denetimde yeniden doğrulanır. İzole betiğin yüklenmesi tek başına yeterli değildir: sayfa tarafındaki paylaşım gözlemcisi güncel sorguya yanıt vermeli ve hâlâ kullanılan yakalama yöntemi olmalıdır. Doğrulama, sekmenin belge kimliğine yöneltilir; yenilenmiş veya kapanmış belgenin eski kaydı yeterli sayılmaz. Gözlemci kurulamıyorsa ya da yanıt gelmezse yenileme uyarısı korunur. Bu kontrol normal paylaşım çağrısını veya kilit yolunu bekletmez. Güncellemeyi yükledikten sonra açık Meet sekmelerini yenilemek gerekir.

## Ana senaryolar

Her desteklenen paylaşım kaynağını en az üç kez tekrarlayın. Tekrarlardan biri soğuk service worker ile, biri paylaşım seçicisinde çok hızlı onayla yapılmalıdır.

| Senaryo | Beklenen sonuç |
|---|---|
| Sekme paylaşımı | Paylaşım seçicisi açılırken WhatsApp perdeye geçer; alıcı kaydında sızıntı karesi yoktur. |
| Pencere paylaşımı | Aynı koruma uygulanır; ilk kare ayrıca incelenir. |
| Tüm ekran paylaşımı | WhatsApp sayfası kapanır; OS bildirimlerinin kapsam dışı olduğu unutulmaz. |
| Seçiciyi iptal etme | Popup son olayı hata/iptal olarak gösterir; perde açık kalır. |
| Meet paylaşımını durdurma | Bitiş sinyali algılanırsa son olay “sona erdi” olur. Her durumda perde açık kalır; sinyal gelmeyen durdurma yolu ayrıca raporlanır. |
| Başka katılımcının paylaşması | Bu tarayıcıda `getDisplayMedia()` çağrılmadığı için otomatik kilit tetiklenmez. |
| Meet sekmesini kapatma | Perde açık kalır. |
| Birden fazla Meet sekmesi | Bir sekmenin bitişi diğerinin uyguladığı kilidi kaldıramaz. |

## Kayıt matrisi

Her denemede şu bilgileri raporlayın:

- İşletim sistemi ve sürümü
- Chrome sürümü ve arayüz dili
- Meet hesap/katılım türü
- Sekme, pencere veya tüm ekran paylaşımı
- Soğuk/sıcak service worker
- Popup'taki son Meet olayı
- WhatsApp sekmelerinin doğrulama sonucu
- Alıcı kaydında görülen sızıntı karesi sayısı

Kabul hedefi desteklendiği ilan edilecek her akışta **0 sızıntı karesi**dir. Tek bir sızıntı bile ilgili akış için yayın engelidir. Böyle bir durumda toplantıya katılırken önceden manuel kilitleme akışıyla yeniden test yapılır.

## 0.2.1 zamanlama ölçümleri

Paylaşım isteği artık yalnızca entegrasyon ayarını ve güncel site iznini kontrol eder. Popup'a yönelik Meet sekmesi/betik/geçmiş sorguları kilit yolundan çıkarılmıştır. Kalıcı kilit bayrağı kaydedildikten sonra WhatsApp sekmelerine paralel bildirim yapılır. Olay ve ölçüm kayıtları bu işlemin arkasından yazılır; ölçüm kaydı hatası kilitlemeyi engellemez.

Popup'ta **Google Meet → Test ölçümleri** bölümünü açın. **Temizle** önceki ölçümleri siler; **Yenile** tamamlanmış son olayları getirir. Otomatik sorgulama yapılmaz, böylece test sırasında worker'ın uyuması engellenmez. En yeni olay en üsttedir; hız değerlendirmesinde **Paylaşım isteği** satırını kullanın. **Yakalama başladı** satırı, kaynak seçimi bittikten sonraki ikinci kilitleme sinyalidir.

| Ölçüm | Anlamı |
|---|---|
| Sinyal → worker | Sayfanın bildirdiği zaman ile worker'a ulaşma arasındaki yaklaşık süre; worker uyanmasını da içerebilir. |
| Yetki kontrolü | Entegrasyon ayarı ve güncel site izninin okunma süresi. |
| Kilit durumu kaydı | Durum kuyruğu ve yerel kilit bayrağının kaydedilme süresi. |
| Yayın → ilk / son DOM yanıtı | WhatsApp sekmelerine ulaşma ve uygulama yanıtının worker'a dönüş süresi. |
| Yayın doğrulama süresi | Sekme sorgusu ve tüm yanıtların/zaman aşımlarının tamamlanma süresi. |
| Sinyal → son DOM uygulaması | Yanıtlayan WhatsApp belgelerinin bildirdiği son uygulama zamanına kadar yaklaşık süre. |

Worker içi süreler monotonik saatle ölçülür. Sayfa kaynaklı ve belgeler arası zamanlar yaklaşık değerlerdir; güven kararı vermez. Saat tersliği veya 60 saniyeden büyük fark varsa “ölçülemedi” gösterilir. DOM uygulaması tarayıcının boyama, ekran yakalama veya izleyiciye gönderme anı değildir. Eksik sekme yanıtında süreler yalnızca yanıtlayan sekmeleri kapsar. Sorguda sekme bulunmaması başarı sayılmaz. Her sekmenin yanıtı için 1,5 saniye sınır vardır; süre aşımı kilidi açmaz.

Son 30 olay yalnızca `chrome.storage.session` içinde tutulur; Chrome yeniden başladığında/uzantı yeniden yüklendiğinde temizlenir. Worker'ın uyuyup uyanması kayıtları silmez. Kaydedilenler olay türü, eklentinin ürettiği rastgele kayıt kimliği, zamanlar, süreler ve sekme sayılarıdır. Toplantı adresi, kişi bilgisi, mesaj, görüntü, ses, akış kimliği veya sekme kimliği kaydedilmez. “Temizle” sırada bekleyen eski ölçümlerin geri yazılmasını da engeller.

### Karşılaştırmalı canlı deneme

1. Yenilenmiş iki WhatsApp sekmesi ve bir Meet sekmesiyle başlayın. Otomatik kilitlemeyi ölçerken önce mevcut kilidi açık kullanıcı onayıyla kaldırın; zaten kilitli ekranla yapılan deneme geçiş hızını ölçmez.
2. **Test ölçümleri → Temizle** seçin, popup'ı kapatın. Paylaşımı başlatın, aynı paylaşım kaynağını seçin ve sonra durdurun. Popup'ı yeniden açıp **Paylaşım isteği** ölçümlerini kopyalayın.
3. Sekme/pencere/tüm ekran için desteklenen her kaynağı en az üç kez deneyin. Hızlı seçim ve soğuk worker tekrarlarını dahil edin. Soğuk worker için Perde'nin worker denetleyicisini açmadan, popup kapalıyken Chrome uzantı sayfasında worker'ın etkin olmadığını doğrulayın; canlı test boyunca DevTools açık kalmasın.
4. Önizlemede sohbetin kısa görünmesini ayrı not edin. İzleyici cihazındaki kaydı paylaşım isteğinden önce başlatın; alıcı kaydını kare kare inceleyin. Önizleme ve alıcı görüntüsü aynı kanıt değildir.
5. Aynı denemeyi **önceden manuel kilitleyerek**, WhatsApp sekmelerinde perdeyi doğruladıktan sonra tekrarlayın. Bu karşılaştırma, kilitlemeyi paylaşım anından daha erkene taşımanın etkisini gösterir.
6. Alıcıda tek bir sızıntı karesi varsa o otomatik akış geçmez. Sonraki geliştirme toplantıya girişte önceden kilitleme olur; katılım tespiti ayrıca doğrulanmalıdır.

Raporlama tablosu (ölçümleri uydurmadan doldurun):

| Deneme | Kaynak | Worker sıcak/soğuk | Otomatik/önceden kilit | Sinyal→worker | Yetki | Kayıt | Son DOM yanıtı | DOM onayı | Önizleme görünmesi | Alıcı sızıntı karesi |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | | | |
| 2 | | | | | | | | | | |
| 3 | | | | | | | | | | |

0.2.1 ölçüm altyapısı hazırlanırken gerçek Chrome gecikmeleri ve izleyici kareleri henüz ölçülmemişti. Daha sonraki kullanıcı ölçümleri aşağıdaki 0.3.1 canlı sonuçları bölümündedir. Otomatik testler yapay olarak geciktirilen depolama/izin/sekme yanıtlarını kullanır; ilk kare kabul kanıtı oluşturmaz.

Teknik dayanaklar: [Chrome oturum depolaması](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas), [sekmeye mesaj gönderme](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-sendMessage), [ekran yakalama ve kullanıcı etkileşimi](https://www.w3.org/TR/screen-capture/#dom-mediadevices-getdisplaymedia). Orijinal ekran yakalama çağrısına asenkron bekleme eklenmemiştir.

## Bilinen fizibilite sınırları

- Dinamik içerik betiği, izin verildiği anda zaten açık olan Meet belgesinde `document_start` garantisi vermez; sekme yenilenmelidir.
- `MediaStreamTrack` `ended` olayı her uygulama içi durdurma yolunu kapsamayabilir. Bu nedenle bitiş sinyali kilit açmaz.
- Meet çağrıyı farklı bir çerçeveye veya yeni bir uygulama akışına taşırsa popup “hazır” görünse bile gerçek paylaşım olayı algılanmayabilir. Canlı tekrar testi gerekir.
- Bu prototip Google Meet Web içindir; Meet dışındaki sayfalar ve masaüstü toplantı uygulamaları kapsanmaz.

## 0.3.0 — toplantıya katılım kilidi

**Google Meet → Toplantıya katılırken de kilitle** varsayılan kapalıdır. Ana seçenek kapalıyken pasiftir ama tercihi saklanır. Ayar mevcut görüşmede açılırsa katılım tanınır tanınmaz bir kez kilitlenir. Her iki anahtarı kapatmak veya görüşmeden ayrılmak kilidi açmaz. Paylaşım isteğindeki kilit bu seçenekten bağımsız kalır.

Katılım gözlemcisi isolated-world içinde, normal Meet oda yolunda görünür TR/EN “görüşmeden ayrıl” kontrolü ve en az bir mikrofon/kamera/sunum kontrolünü birlikte arar. Ana sayfa ve katılma/kamera hazırlık ekranı kilitlemez. Tanınmayan yol, dil veya kontrollerde katılım varsayılmaz. URL/kod yalnızca belge içinde yol değişimini ayırt etmek için geçici olarak kullanılır; worker'a gönderilmez, depolanmaz. Sohbet ve katılımcı listesi taranmaz.

Yalnızca DOM'da kontrolün kaybolması yeni katılım oluşturmaz. Tanınmış katılım ekranından sonra en az 600 ms süren olumlu hazırlık/yeniden katılma belirtisi veya farklı oda yolu yeni bir katılıma izin verir. Bu, araç çubuğu yeniden çizilirken kullanıcının manuel açtığı kilidin tekrar uygulanmasını önler. Belgenin yenilenmesi yeni bir katılım sayılır. Normal paylaşımda kullanılan sayfa mesaj köprüsü `meeting-joined` olayını kabul etmez; bu olay yalnızca isolated gözlemciden gelebilir.

Aynı katılım olayı worker'a tekrar ulaşırsa, belge/sekme ve geçici katılım kimliğiyle oturum belleğinde tekilleştirilir. Bu kayıt worker uyanınca korunur; sekme kapanınca silinir. Toplantı bağlantısı, kodu veya katılımcı bilgisi içermez. Son 64 katılım kimliği tutulur. Kilit/izin hatası veya eksik sekme yanıtında gözlemci “doğrulanamadı” gösterir; aynı katılımda tekrar tekrar kilit denemesi yapmaz. Manuel kilit kullanılabilir. Bu sürümde oturuma ait bu bilgi bir kimlik doğrulama mekanizması değildir.

**Durumu denetle** açık Meet belgelerini sorgular. “Katılım algılandı ve erken kilit uygulandı” geçmişteki tek seferlik işlemi belirtir; güncel kilit durumu üst bölümde gösterilir. Gözlemci yanıt vermiyorsa Meet sekmesini yenileyin; kontroller tanınmıyorsa veya kilit doğrulanamıyorsa manuel kilidi kontrol edin. Yeni gözlemci, yalnızca uzantıyı yeniden yüklemekle önceden açık Meet belgesine eklenmez; Meet sekmesi de yenilenmelidir.

### Canlı kabul deneyi

1. Uzantıyı ve WhatsApp/Meet sekmelerini yenileyin. Sürüm `0.3.1` olmalı. Google Meet anahtarını ve alt katılım anahtarını açın.
2. WhatsApp kilidini kaldırın. Meet ana sayfasında ve kamera hazırlık ekranında WhatsApp açık kalmalı.
3. Görüşmeye katılın. Ekran paylaşımına basmadan WhatsApp kilitlenmeli. **Durumu denetle** sonucu ve **Test ölçümleri → Toplantıya katılım** olayını kontrol edin.
4. Görüşmede kalırken kilidi manuel açın. Mikrofon/kamera değişimi, sohbet panelinin açılıp kapanması ve sıradan DOM değişiklikleri yeniden kilitlememeli. Yeni ekran paylaşımı isteği ise yine kilitlemeli.
5. Görüşmeden çıkın; perde kendiliğinden kalkmamalı. Kilidi manuel açıp yeniden katılın; yeni katılım bir kez kilitlemeli.
6. Katılım alt seçeneğini kapatıp yeni görüşmeye katılın; katılım kilitlememeli, paylaşım isteği kilitlemeli. Görüşme devam ederken alt seçeneği açın; mevcut tanınan katılım bir kez kilitlenmeli.
7. Ana Meet anahtarını kapatın; alt seçenek seçimini koruyarak pasif görünmeli, mevcut perde korunmalı. Ana anahtarı yeniden açın; gerektiğinde Meet'i yenileyin.
8. Aynı katılımda worker uyuyup uyandıktan sonra bir arayüz değişikliği yapın. Manuel açılmış kilit tekrar uygulanmamalı. İki ayrı Meet sekmesindeki katılımlar ise bağımsız değerlendirilir.
9. Katılmadan doğrudan sunma akışında mevcut paylaşım isteği algılama çalışmalı; bu yol için katılım öncesi koruma iddia edilmez.
10. Son olarak, katılımda kilitlenmiş WhatsApp sekmesini doğrulayın; paylaşım önizlemesini ve ikinci cihazdaki alıcı kaydını inceleyin.

Bu adaptör sentetik TR/EN kontrol örnekleriyle test edilmiştir. Canlı DOM ve hesap/katılım türleri kullanıcı deneyiyle doğrulanmadan evrensel Meet desteği iddia edilmez. Katılım kontrolü tanınmıyorsa **Durumu denetle** mesajını ve arayüz dilini not edin; gerçek sohbet veya toplantı bağlantısı paylaşmayın.

## 0.3.1 — Türkçe katılım algılama ve durum denetimi düzeltmesi

Kullanıcının canlı Meet arayüzünde bildirdiği “Görüşmeden çık” etiketi önceki listede yoktu; “Görüşmeden ayrıl” ile birlikte artık desteklenir. Görünür mikrofon/kamera/sunum kontrolüyle birlikte bulunması hâlâ zorunludur. Hazırlık ekranı, gizli çıkış düğmesi veya tek başına çıkış düğmesi katılım sayılmaz.

Denetleme düğmesi işlem sürerken “Denetleniyor…” yazar ve tekrar tıklamayı engeller. Aynı sonuç dönse de bitiş saati gösterilir. Gözlemci denetimin tetiklediği veya sürmekte olan kilit yanıtını en fazla 2 saniye bekler; daha uzun sürerse “kilit yanıtı bekleniyor” gösterir. Worker'ın gözlemci yanıt süresi sınırı 3 saniyedir. Popup'taki durum isteklerinin her biri 5 saniyede zaman aşımına uğrar ve düğme yeniden kullanılabilir hâle gelir. Kilit durumu, Meet denetiminden sonra okunur.

Denetim mesajları artık yanıt vermeyen/etkin olmayan gözlemciyi, tanınmayan kontrolleri, beklenen kilidi ve başarısız kilit doğrulamasını ayırır. Ham düğme metinleri veya toplantı bilgileri kaydedilmez. Manuel açmadan sonra aynı katılım için yeniden kilit gönderilmez.

Yeni metin, geciken yanıt, hata/zaman aşımı ve popup olay akışı otomatik testlerle doğrulanmıştır. 0.3.1 derlemesinde 52 otomatik test geçmiştir. Kullanıcının düzeltme sonrası canlı sonuçları aşağıdadır; bu sonuçlar yukarıdaki bütün ortam ve akışların test edildiği anlamına gelmez.

### 2 Aralık 2026 — kullanıcı tarafından bildirilen canlı kabul sonuçları

Türkçe Meet arayüzünde “Görüşmeden çık” düğmesiyle katılım algılama düzeltmesinden sonra kullanıcı, toplantıya girişte otomatik kilitlenmeyi birkaç kez tekrarladığını ve sorun görmediğini bildirdi. Paylaşılan ölçümlerde beş katılımın tamamı sorgulanan 1/1 WhatsApp sekmesinden DOM onayı aldı. Aşağıdaki saatler kayıtların UTC saatleridir.

| Katılım zamanı (UTC) | Sinyal → worker | Sinyal → son DOM uygulaması | DOM onayı |
|---|---|---|---|
| 08:24:48.216 | yaklaşık 1 ms | yaklaşık 3 ms | 1/1 |
| 08:26:05.477 | yaklaşık 1 ms | yaklaşık 3 ms | 1/1 |
| 08:26:37.270 | yaklaşık 1 ms | yaklaşık 4 ms | 1/1 |
| 08:27:35.902 | yaklaşık 1 ms | yaklaşık 4 ms | 1/1 |
| 08:28:40.811 | yaklaşık 1 ms | yaklaşık 4 ms | 1/1 |

Aynı kayıtlarda 08:25:09.241 UTC paylaşım isteği için sinyal → worker yaklaşık 361 ms, sinyal → son DOM uygulaması yaklaşık 393 ms ve DOM onayı 1/1 idi. 08:25:12.087 UTC iptal/hata olayında kilit değişmedi. Katılımda önceden kilitlemenin yararı, paylaşım isteği geldiğinde perdenin zaten uygulanmış olmasıdır.

Kullanıcı ayrıca aşağıdaki kontrolleri yaptığını ve herhangi bir sorunla karşılaşmadığını doğruladı:

- Toplantıda kilidi manuel açtıktan sonra mikrofon/kamera değişimi yeniden kilitlemiyor.
- Kilit açıkken toplantıdan çıkıp yeniden katılmak tekrar kilitliyor.
- Katılımda otomatik kilitlendikten sonra paylaşım seçicisinde önceki kısa WhatsApp görünmesi yaşanmıyor.
- **Durumu denetle** tamamlanma saatini ve güncel sonucu gösteriyor.

Bu kapsamda 0.3.1 katılım kilidi düzeltmesinin kullanıcı kabul kontrolleri tamamlandı. Kanıt, kullanıcı gözlemi ve paylaşılan yerel zamanlama kayıtlarıdır; asistan tarafından bağımsız canlı tarayıcı testi yapılmadı. Süreler katılım sinyalinin üretilmesinden sonrasını ölçer; katılma düğmesine basılmasından itibaren geçen toplam süreyi veya izleyiciye ulaşan kareyi ölçmez. Bu denemeler için worker'ın sıcak/soğuk durumu ve tüm paylaşım kaynakları ayrı ayrı raporlanmadı; izleyici kaydının kare kare incelemesiyle sıfır sızıntı kabulü çıkarılmaz.

