# Perde bakım notu

Bir WhatsApp Web veya toplantı uygulaması güncellemesinden sonra aşağıdaki kontrolleri örnek sohbetlerle yapın. Sonucu etkilenen platform, Chrome sürümü, arayüz dili ve gözlenen davranışla birlikte [kabul matrisindeki](kabul-matrisi.md) ilgili teste kaydedin.

## WhatsApp Web değiştiğinde

| Değişen alan | Deneme ve beklenen sonuç |
| --- | --- |
| Ana ekran ve sohbet listesi | Hiç sohbet açmadan Ortak alan ve Yoğun gizlilik profillerini uygulayın. Bir kişi ve ardından grup sohbeti açın. Listede ad, fotoğraf ve son mesaj maskelerini kontrol edin. Listeyi kaydırıp yeni mesaj aldığınızda yeniden kullanılan satırda içerik açığa çıkmamalı. |
| Açık sohbet | Başlıktaki ad ve avatarı, düz yazıyı, alıntılı yanıtı, geç yüklenen medyayı ve dosya kartını deneyin. Ortak alan profilinde düz yazı okunabilmeli ve üzerine gelince titrememeli. Yoğun gizlilikte metin ve medya maskeli kalmalı. |
| Taslak, arama ve paneller | Örnek bir taslak yazın, arama yapın, kişi ve grup bilgilerini ve medya görüntüleyicisini açıp kapatın. Profilin seçtiği alanlar her geçişte maskeli kalmalı. Geçici gösterim sona erdiğinde maske geri gelmeli. |
| Tam perde | İki WhatsApp sekmesinde kilitleyin, yenileyin ve yeni bir sekme açın. Tümünde perde görünmeli. Yeni mesaj sayfa içinde görünmemeli. Onaylı metni tek sekmede gösterip o sekmeyi yenileyin. Boş perde geri gelmeli. |

Tanınmayan bir alanda içeriğin gizli kaldığını ve menünün eksik doğrulamayı bildirdiğini kontrol edin. Tanı için menüdeki yapı raporunun öğe sayılarını kullanın. Örnekle eşleşen otomatik denetimler ve canlı ölçütler T01–T03, T09, T11, T12, T14 ve T17’de yer alır.

## Meet, Zoom Web veya Teams Web değiştiğinde

1. Değişen hizmette katılım kilidini açın. Bekleme ekranından toplantıya girin. WhatsApp, gerçek katılımdan sonra ve paylaşım seçicisini açmadan önce kilitlenmeli. Özellikle Zoom ve Teams’te toplantı kontrollerinin iç çerçevede açıldığı akışı da deneyin.
2. Katılım kilidini kapatıp sekme, pencere ve tüm ekran paylaşımını ayrı deneyin. Normal seçimde, hızlı seçimde ve arka plan çalışanı durdurulduktan sonra ikinci cihazdan kaydı inceleyin. Paylaşanın yerel önizlemesini ve izleyicide sohbetin göründüğü kare sayısını ayrı kaydedin. Ardından önceden kilitleyip yerel önizlemeyi yeniden kontrol edin.
3. Seçiciden vazgeçin, paylaşım kaynağını değiştirin, uygulamadan ve Chrome çubuğundan durdurun, toplantı sekmesini kapatın. Kilit sürmeli. Algılanan bitişte onaylı metin kalkmalı. İki toplantı etkinken birini kapatmak diğer paylaşımın kilidini açmamalı.
4. Erken kilit kapalıyken karşı katılımcının paylaşmaya başlayıp bitirmesini deneyin. Açık WhatsApp sekmesinin durumu değişmemeli. Ardından hizmetin iznini geri alın. Yalnız ilgili entegrasyon kapanmalı ve etkin kilit korunmalı.

T04–T07 bu akışların kanıtlarını içerir. İşletim sistemi izin istemediyse sonucu “izin sorulmadı” olarak kaydedin. Uzantının sekmeden aldığı onay, izleyici kaydındaki kare ölçümünden ayrı tutulur.

## Yeni ZIP’i doğrulama

1. Depo kökünde `npm.cmd run check`, ardından `npm.cmd test` çalıştırın. Derlenmiş uzantı için `node --test --test-concurrency=2 tests/*.browser.mjs` komutunu kullanın.
2. [Paketleme komutunu](../README.md#teslim-zipi) adayın etiketiyle iki kez çalıştırın. İki çalıştırmanın SHA-256 değerlerini karşılaştırın. Arşivin kökünde doğru sürümü içeren `manifest.json` ve manifestte tanımlı dört PNG bulunmalı. Mağaza ekran görüntüleri `docs/store-assets` altında tutulur.
3. ZIP’i boş bir klasöre çıkarın ve temiz bir Chrome profilinde bu klasörü paketlenmemiş uzantı olarak yükleyin. İlk kurulum, simgeler, menüden kilitleme ve sekmenin kilit onayını kontrol edin. Test sohbeti perde arkasında gizli kalmalı ve etkileşime kapalı olmalı.

## 0.15.1 adayının kontrol kaydı

- Yerel etiket `v0.15.1`, paket kaynak commiti `4994e8e`. Etiketten yapılan iki bağımsız derleme aynı `releases/perde-0.15.1.zip` dosyasını üretti. Boyutu 231857 bayt, SHA-256 değeri `d4abb39a8208417fe77a8968e68e055a44e4fa296fea96d9dc4e34038245b0b5`.
- Tip denetimi, 204 birim testi ve 17 sentetik Chrome test dosyası geçti. Arşivdeki dört simge kaynak PNG’leriyle eşleşti.
- ZIP’ten çıkarılan uzantı temiz Chrome 159.0.8154.113 profilinde yüklendi. İlk kurulum açıldı ve tarayıcı dört simgeyi de okuyabildi. Menüden kilitlemede örnek WhatsApp sohbeti yeşil perdeyle örtüldü, sayfa etkileşime kapandı ve Durum özeti 1/1 sekme onayı gösterdi.
- Bu adayda canlı toplantı denemeleri tekrarlanmadı. Önceki izleyici kayıtlarının kapsamı ve kısmi kalan koşullar [kabul matrisinde](kabul-matrisi.md) yer alıyor.
