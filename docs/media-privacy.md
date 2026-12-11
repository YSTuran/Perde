# Medya ve dosya kartları maskesi (0.10.0)

**Günlük gizlilik → Açık konuşmada gizle → Medya ve dosya kartları** bağımsız bir seçenektir. Ortak alan profili artık medyayı da gizler; normal metin mesajları okunabilir kalır. Özel profilde medya ve mesaj metni ayrı seçilir. Eski özel tercihler korunur; yeni özel medya tercihi kapalı başlar. 0.14.0’dan itibaren [Yoğun gizlilik](daily-privacy.md) bu maskeyi diğer günlük maskelerle birlikte açar.

Fotoğraf, video, GIF, çıkartma, dosya/ses kartı, canvas, arka plan medyası ve medya içeren alıntı tanınırsa mesaj balonunun tamamı opak olarak kapatılır. Açıklama, dosya adı ve balon içindeki indirme/oynatma düğmeleri de gizlenir. Normal metin ancak tanınan metin yapısında ve medya işareti bulunmadığında görünürdür. Bilinmeyen mesajlar gizli kalır ve kısmi durum bildirilir. Kaydırma çalışır; fareyle üzerine gelmek maskeyi kaldırmaz.

Bu görsel bir korumadır. Ses durdurulmaz; dosya/resim adresi değiştirilmez, indirme başlatılmaz ve içerik depolanmaz. Yazma alanı, arama sonuçları ve kişi/grup bilgi panelleri bu seçeneğin hedefi değildir. Tam Sunum kilidi ve onaylı mesaj önceliklerini korur.

## Açılan görüntüleyici

Medya görüntüleyicisi, dosya adı, açıklaması ve küçük resimleriyle birlikte gizlenir. Tanınan tek kapatma düğmesi yalnızca × işaretiyle kullanılabilir kalır. İndirme, yönlendirme ve başka içerik açma düğmeleri gösterilmez. Koruma açıkken balondan medya açma devre dışıdır; koruma açılmadan önce açık olan veya sonradan programatik açılan görüntüleyici de değerlendirilir.

Güvenle ayrılamayan iletişim kutuları ve açılır pencereler de tedbirli olarak kapatılır. Kapatma düğmesi tanınamazsa kısmi durum gösterilir; uygulama destekliyorsa Escape ile çıkılabilir veya günlük profil kapatılabilir. Görüntüleyicinin tanımlayıcısı kaybolduğunda önceki koruması kaldırılmaz. Bir görüntüleyicinin gizlenmesi, tüm WhatsApp yüzeylerinin desteklendiği anlamına gelmez.

## Uygulama ve doğrulama

- Kod `src/content/daily-media.ts`, stiller `public/content/media.css` içindedir. Konuşma alanı bulma işlevi mesaj modülüyle paylaşılır. Mevcut gözlemci kullanılır; medya değişimleri listeyi ve başlığı yeniden taratmaz.
- Konuşma sınırı tek olarak belirlenemiyorsa tam uyarı perdesi uygulanır. Tanınan bölgede en fazla 500 balon ve 5000 öğe, en fazla 20 görüntüleyicide kapatma kontrolü işlenir; sınır aşılması korumayı açmaz.
- Yeni içerik CSS ile önce gizlenir. Medya eklenen eski metin satırı görünürlüğünü kaybeder. Görüntüleyicide ek görünürlük kurallarına karşı opaklık da kullanılır; tam kilit açıkken kapatma düğmesi dahil sayfa içeriği kapalıdır.
- Medya özelliğinde kullanılan şema 4, 0.11.0'da şema 5'e, 0.12.0'da arama tercihiyle şema 6'ya taşınır. V6 durum raporunda medya ayrı doğrulanır; eski, eksik veya çelişkili yanıt tam koruma sayılmaz. Yeni izin ve bağımlılık yoktur.
- 0.12.0 ile 175 otomatik test ve toplam 244 sentetik Chrome kontrolü geçti. Medyaya ait 43 kontrol; türler, bağımsız seçenekler, yeniden kullanılan satır/görüntüleyici, yerel dialog/popover/tam ekran, kapatma, yenileme, yapı sınırları ve menüyü kapsar.

Seçici referansları: [medya ve görüntüleyici örnekleri](https://github.com/SyeddTaha/whatsapp-web-privacy-blur/blob/main/content.js), [image-thumb örneği](https://greasyfork.org/en/scripts/584848-whatsapp-web-blur-chat-images/code) ve [çıkartma örneği](https://greasyfork.org/en/scripts/587557-whatsapp-web-plus/code). Bunlar WhatsApp'ın resmî API sözleşmesi değildir. Kullanıcı medya maskesini canlı denediğini ve sorunsuz çalıştığını bildirdi. Her medya türünün ayrı ayrı denendiği veya izleyici kaydının kare kare incelendiği doğrulanmış değildir.

## Canlı deneme

1. Chrome uzantılar sayfasından Perde'yi yeniden yükleyin ve bütün WhatsApp sekmelerini yenileyin. Denemek için Sunum kilidini açık onayla kaldırın.
2. Yalnızca **Medya ve dosya kartları** kutusunu açın. Kişi/grup sohbetinde fotoğraf, video, GIF, çıkartma ve dosya deneyin. Medya mesajının açıklaması ve dosya adı gizli, normal metin mesajı görünür olmalı.
3. Metin maskesini de açın, ardından seçenekleri ayrı ayrı kapatıp açın. Seçilen diğer maske korunmalı. Kaydırma, yeni medya gelmesi, sohbet değişimi ve yenilemeyi deneyin.
4. Medya maskesi kapalıyken bir fotoğraf görüntüleyicisi açın; maskeyi açınca görüntü, açıklama ve küçük resimler kapanmalı. Tanınan × düğmesiyle çıkılabilmeli. Video/tam ekran görünümünü de deneyin.
5. Ortak alan'a geçince medya da kapanmalı; Özel'e dönünce son tercihler geri gelmeli. Sunum kilidi uygulanıp kaldırılınca günlük profil devam etmeli.
6. Sarı uyarı varsa **Günlük durumu denetle** sonucundaki medya mesajını paylaşın. Kişisel dosyayı, sohbet metnini veya ekran görüntüsünü göndermek gerekmez.
