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
2. Chrome `chrome://extensions` sayfasında Perde'yi yeniden yükleyin.
3. En az bir WhatsApp Web sekmesi açın ve sentetik konuşma verisi kullanın.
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
| Meet paylaşımını durdurma | Son olay “sona erdi” olur; perde açık kalır. |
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

## Bilinen fizibilite sınırları

- Dinamik içerik betiği, izin verildiği anda zaten açık olan Meet belgesinde `document_start` garantisi vermez; sekme yenilenmelidir.
- `MediaStreamTrack` `ended` olayı her uygulama içi durdurma yolunu kapsamayabilir. Bu nedenle bitiş sinyali kilit açmaz.
- Meet çağrıyı farklı bir çerçeveye veya yeni bir uygulama akışına taşırsa popup “hazır” görünse bile gerçek paylaşım olayı algılanmayabilir. Canlı tekrar testi gerekir.
- Bu prototip Google Meet Web içindir; Meet dışındaki sayfalar ve masaüstü toplantı uygulamaları kapsanmaz.

