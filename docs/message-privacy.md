# Açık konuşmada mesaj metni maskesi (0.9.0)

**Günlük gizlilik → Açık konuşmada gizle → Mesaj metinleri** seçeneği Özel profili açar. Liste ve başlık kutularından bağımsızdır. Ortak alan normal metin mesajlarını görünür bırakır; Özel'e dönünce son tercih geri gelir. Eski ayarlar korunur ve yeni seçenek kendiliğinden açılmaz.

Gelen/giden balonların metinleri, alıntıları, gönderen adları, bağlantı yazıları ve fotoğraf açıklamaları gizlenir. Balon yerinde boş, opak bir alan gösterilir. Tepkiler, saatler ve balon içi düğmeler de gizlidir; üzerine gelmek veya Tab ile odaklanmak metni açmaz. Normal konuşma alanında geçmiş kaydırılabilir. Mesaj içeriği değiştirilmez, kopyalanmaz veya depolamaya gönderilmez; bu görsel bir maskedir, içerik WhatsApp'ın DOM'unda kalır.

Yalnızca mesaj metni maskesi açıkken tanınan fotoğraf/video öğeleri görünür kalır. 0.10.0'da eklenen bağımsız [medya maskesi](media-privacy.md) açılırsa bunlar da gizlenir. Maske açıkken medya öğelerinde fare etkileşimi devre dışıdır. Yazma alanındaki taslak, arama sonuçları, kişi/grup bilgi panelleri ve diğer WhatsApp yüzeyleri kapsam dışındadır. Ekran paylaşımı için tam Sunum kilidi önceliklidir; günlük tercih değiştirmek kilidi veya onaylı mesajı kaldırmaz.

## Küçük ve bağımsız uygulama

- `src/content/daily-messages.ts` yalnızca mesaj bölgesini sınıflandırır; stiller `public/content/messages.css` içindedir. Mevcut günlük gözlemci kullanılır; mesaj değişimi liste/başlığı yeniden taratmaz.
- `#main` altında tek `conversation-panel-messages` aranır; yoksa tek `role=application` alternatifi kullanılır. Başlık, footer veya yazılabilir alan içeren aday reddedilir.
- `.message-in`, `.message-out` ve `data-testid=msg-container` balonları tanınır. Tüm alt metinler CSS ile gizlenir; yalnızca `image-thumb` içindeki resimler ve video öğeleri geri gösterilir.
- Yeni/tanınmayan dallar gizli başlar. Bilinmeyen tarih/sistem satırları kısmi sonuç üretir. Araç ipucu, kapsayıcıda doğrudan metin, 500 balon veya 5000 kapsayıcı sınırı nedeniyle bölge doğrulanamazsa geri gösterilmez. Bölgenin konumu da belirlenemiyorsa tüm sayfa geçici perdeyle kapanır.
- Menü liste/başlık/mesaj doğrulamasını ayrı gösterir. Kısmi, gizli tutulan, açık konuşması olmayan ve yanıt alınamayan sekmeler tam mesaj doğrulamasına eklenmez.
- 0.9.0'da şema 3 kullanılmıştır; 0.10.0 medya güncellemesi mevcut tercihleri koruyarak şema 4'e taşır. Yeni izin veya bağımlılık yoktur. Testler `tests/message-settings.test.mjs` ve `tests/messages.browser.mjs` dosyalarındadır.

Seçiciler için [mesaj kapsayıcısı referansı](https://enesosmanoglu.github.io/whatsapp_py/reference/css/), [mesaj satırı referansı](https://github.com/WesamAbadi/whatsapp-ai-responder) ve [fotoğraf alanı referansı](https://greasyfork.org/en/scripts/584848-whatsapp-web-blur-chat-images/code) incelendi. Bunlar resmî WhatsApp sözleşmesi veya canlı uyumluluk garantisi değildir.

## Canlı deneme

1. Chrome uzantılar sayfasından Perde'yi yeniden yükleyin, bütün WhatsApp sekmelerini yenileyin. Deneme için tam Sunum kilidini açık onayla kaldırın.
2. Yalnızca **Mesaj metinleri** kutusunu açın. Kişi ve grup sohbetlerinde gelen/giden mesajı, alıntıyı, gönderen adını ve bağlantı açıklamasını kontrol edin. Liste/başlık ayrı kutuları kapalıysa görünür kalmalı.
3. Yeni mesaj alın/gönderin; geçmişi yukarı kaydırın, sohbet değiştirin, sekmeyi yenileyin ve ikinci WhatsApp sekmesi açın. Metin maskesi korunmalı, günlük durum raporu mesajları ayrı saymalı.
4. Ortak alan'a geçince normal metin mesajları görünmeli; yeniden Özel'e geçince kayıtlı maske geri gelmeli. Kutuyu kapatınca özgün görünüm dönmeli.
5. Günlük maske açıkken Sunum kilidini uygulayın ve kaldırın. Tam perde öncelikli olmalı; kaldırınca mesaj maskesi devam etmeli. Onaylı mesaj da kendi kurallarını korumalı.
6. Sarı uyarı çıkarsa durum metnini kaydedin. Tanınmayan alanda günlük profili kapatarak özgün görünüme dönülebilir; kişisel sohbet içeriğini paylaşmak gerekmez.

165 otomatik test ve 126 sentetik Chrome kontrolü geçti; bunların 39'u mesaj davranışını sınar. Kullanıcı sonraki canlı denemesinde mesaj metinlerinin düzgün çalıştığını bildirdi.
