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
2. Chrome `chrome://extensions` sayfasında Perde'yi yeniden yükleyin; sürümün `0.2.1` olduğunu doğrulayın.
3. Mevcut **WhatsApp Web ve Meet sekmelerini yenileyin**. WhatsApp içerik betiğinin eski sürümü yeni DOM onayını göndermez ve doğrulanmamış sayılır. Sentetik konuşma verisi kullanın.
4. Perde popup'ında **Google Meet** anahtarını açıp yalnızca Meet site iznini onaylayın.
5. Meet sekmesi daha önceden açıksa popup'ın yenileme uyarısını izleyip sekmeyi yenileyin.
6. Popup'ta “Sinyal köprüsü hazır” yazısını doğrulayın. Bu yazı ilk kare testinin geçtiği anlamına gelmez.
7. İkinci cihazda veya ayrı bir katılımcıda alıcı ekran kaydını paylaşım isteğinden önce başlatın.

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

Bu sürüm için gerçek Chrome gecikmeleri ve izleyici kareleri henüz ölçülmedi. Otomatik testler yapay olarak geciktirilen depolama/izin/sekme yanıtlarını kullanır; ilk kare kabul kanıtı oluşturmaz.

Teknik dayanaklar: [Chrome oturum depolaması](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas), [sekmeye mesaj gönderme](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-sendMessage), [ekran yakalama ve kullanıcı etkileşimi](https://www.w3.org/TR/screen-capture/#dom-mediadevices-getdisplaymedia). Orijinal ekran yakalama çağrısına asenkron bekleme eklenmemiştir.

## Bilinen fizibilite sınırları

- Dinamik içerik betiği, izin verildiği anda zaten açık olan Meet belgesinde `document_start` garantisi vermez; sekme yenilenmelidir.
- `MediaStreamTrack` `ended` olayı her uygulama içi durdurma yolunu kapsamayabilir. Bu nedenle bitiş sinyali kilit açmaz.
- Meet çağrıyı farklı bir çerçeveye veya yeni bir uygulama akışına taşırsa popup “hazır” görünse bile gerçek paylaşım olayı algılanmayabilir. Canlı tekrar testi gerekir.
- Bu prototip Google Meet Web içindir; Meet dışındaki sayfalar ve masaüstü toplantı uygulamaları kapsanmaz.

