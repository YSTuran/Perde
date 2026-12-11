# Yazma alanı maskesi (0.11.0)

**Günlük gizlilik → Açık konuşmada gizle → Yazma alanındaki taslak** bağımsız bir seçenektir. Ortak alan profilinde kapalıdır. Özel profilde seçim kaydedilir; diğer maskeleri ve sunum kilidini değiştirmez.

Taslak; odak, seçim, yazma, silme ve yapıştırma sırasında görünmez. Gerçek WhatsApp düzenleyicisi ve gönderme işleyicisi korunur. Uzantı metni okumaz, değiştirmez veya kaydetmez. Yazma alanındaki alıntı ve bağlantı önizlemeleri de gizlenir. Yalnızca tanınan gönderme düğmesi sabit bir okla gösterilir; bu alanın diğer araç düğmeleri gizli kalır. Gönderilen mesajın konuşmada gizli kalması için ayrıca **Mesaj metinleri** seçilmelidir.

Bu görsel bir maskedir; içerik WhatsApp DOM’unda kalır. Arama ayrı [arama maskesinin](search-privacy.md) kapsamındadır. Kişi/grup panelleri, yazma alanı dışındaki emoji/kişi öneri pencereleri, ek dosya düzenleyicileri ve işletim sisteminin klavye/IME pencereleri bu seçeneğin kapsamına girmez. Sunum kilidi ve onaylı metin önceliklidir; ekran paylaşımında tam sunum kilidi kullanılmalıdır.

## Uygulama ve doğrulama

- Küçük modül: `src/content/daily-composer.ts`; stiller: `public/content/composer.css`. Yeni gözlemci, bağımlılık veya izin eklenmez. Aynı gözlemci yalnızca değişen bölgeyi işler; düzenleyiciye yazılan metin diğer alanları taratmaz.
- `#main` altında tek `footer` ve tek düzenlenebilir alan aranır. Düzenleyicinin opaklığı sıfırdır; görünürlüğünü kapatmak yerine doğal klavye/fare etkileşimi korunur. Yeni veya tanınmayan alan önce gizlidir.
- Alan içindeki belirsiz yapı gizli kalır. Alanın sınırı bulunamazsa tam uyarı perdesi gösterilir. Gönderme düğmesi güvenle tanınamazsa kısmi durum bildirilir. Yerel araç ipucu olan etkileşimli atalar açılmaz.
- Yazma maskesi 0.11.0’da şema 5 ile eklendi. 0.12.0 arama tercihini ekleyerek şema 6’ya taşır; önceki yazma alanı tercihleri korunur. V6 durumunda yazma alanının doğrulaması ayrıdır; eski/eksik/çelişkili yanıt doğrulanmış sayılmaz.
- 0.12.0 ile 175 Node testi ve toplam 244 sentetik Chrome kontrolü geçti. Yazma alanına ait 33 kontrol; klavye/fare girişi, silme, zengin içerik ekleme, Enter/düğmeyle gönderme, odak, sohbet/ayar değişimi, yenileme, bilinmeyen yapı ve tam kilit önceliğini kapsar. Test tarayıcısı yapay sohbet ve taklit uzantı API’si kullanır; gerçek WhatsApp taşıması/canlı DOM kabulü değildir.

Kullanıcı yazma alanı maskesini canlı denediğini ve sorunsuz çalıştığını bildirdi.

## Canlı deneme

1. Chrome uzantılar sayfasından Perde’yi yeniden yükleyin; bütün WhatsApp sekmelerini yenileyin. Sunum kilidini açık onayla kaldırın.
2. Önce yalnızca **Yazma alanındaki taslak** seçeneğini açın. Deneme sohbetinde yazın, silin, çok satır/metin yapıştırın ve emoji kullanın. Taslak, üzerine gelince veya seçilince görünmemeli.
3. Deneme mesajını Enter veya gönderme düğmesiyle gönderin. İkisi de WhatsApp ayarlarınıza uygun çalışmalı; mesaj metni maskesi kapalıysa gönderilen mesaj konuşmada görünmelidir.
4. Göndermeden sohbet değiştirip geri dönün; sayfayı yenileyin. Geri gelen taslak maskeli kalmalı. Diğer maskelerle birlikte ve ayrı ayrı deneyin.
5. Ortak alan profilinde yazma alanı açık kalmalı; Özel’e dönünce tercihiniz geri gelmeli. Sunum kilidi açılıp kaldırılınca taslak maskesi sürmeli.
6. **Günlük durumu denetle** altında yazma alanının sonucunu kontrol edin. Uyarı varsa yalnızca uyarı metnini paylaşın; özel taslağı göndermeniz gerekmez.
