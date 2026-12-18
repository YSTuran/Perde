# Sekmeli uzantı menüsü (0.15.0)

Menü, uzun tek sayfa yerine Gizlilik, Sunum, Toplantılar ve Durum özeti sekmelerinden oluşur. Açılışta Gizlilik gösterilir. Boyutu sabit 520 × 600 pikseldir. Ölçüler `public/popup/popup.css` dosyasının başındaki `--popup-width` ve `--popup-height` değişkenlerinden ayarlanır. HTML ve body aynı ölçüleri kullanır; ilk açılıştaki küçük pencereye göre daralmaması için boyutlar vw/vh ile sınırlanmaz. Yalnızca orta içerik bölümü kayar. Kilit düğmesi, kilit onayı, önemli uyarılar, sekmeler ve yardım bağlantısı görünür kalır.

## Kullanım

- **Gizlilik:** Profil, kısa kapsam açıklaması ve denetim özeti. Maskeleri düzenle altında liste, başlık, açık konuşma, arama/bilgi panelleri bulunur. Sayılar seçili maske sayısıdır; DOM doğrulaması sayılmaz. Özel profile geçildiğinde ayrıntılar açılır. Özel tercihler mevcut ayar işleyicisiyle korunur.
- **Sunum:** Hedef sekme, metin hazırlama, önizleme, açık onay ve metni kaldırma. Sekme değiştirirken DOM yeniden oluşturulmaz; yerel taslak ve önizleme korunur. Menü kapatıldığında mevcut temizleme davranışı sürer. Metin bu menü tarafından depolanmaz.
- **Toplantılar:** Meet, Zoom Web ve Teams Web ayrı katlanır bölümlerdir. Başlıkta açık/kapalı veya kontrol gerekli bilgisi görünür. Katılım alt seçeneği yalnızca ana otomasyon açıkken gösterilir; kapatmak saklanan alt tercihi değiştirmez. İzin isteme işlemi doğrudan kullanıcı etkileşiminde çalışmaya devam eder.
- **Durum özeti** günlük profil, tam sunum kilidi ve üç toplantı entegrasyonunun son denetim sonucunu beş satırda gösterir. Bir satır seçildiğinde ilgili bölüm açılır.
- **Yardım ve tanı:** Günlük alan raporu, platform başına toplantı ölçümleri ve kapsam açıklamaları. Eski yönergelerdeki “Günlük durumu denetle” artık Gizlilik → Denetle; alan raporu Ayrıntılar bağlantısındadır.

Kapalı bir bölümdeki doğrulama uyarısı üstte Dikkat satırıyla belirtilir. İncele, tam uyarı metinlerini ve ilgili bölümü açan bağlantıları gösterir. Başarılı tekrar denetiminde eski uyarı kalkar. Tam sunum kilidi doğrulaması üstte ayrıca gösterilir; günlük kontrol, başarısız tam kilit onayını silmez.

## Yapı

HTML mevcut kontrol kimliklerini korur. `menu.ts` yalnızca görünüm, klavye/odak ve uyarı bağlantılarını yönetir; uzantı mesajı göndermez. `daily-summary.ts` seçili maskeler ile kısa günlük durumunu gösterir. Mevcut panel modülleri izin, ayar, önizleme ve kilitleme işlerini yürütür. Yeni izin, ayar şeması veya bağımlılık eklenmez.

Sekmelerde ok tuşları, Home/End ve doğal Tab sırası desteklenir. Yardımdan dönünce önceki bölüm ve odağa geri dönülür. Gizli paneller klavye odağı almaz. Maskeler, ayrıntılar ve platform başlıkları yerel details/summary öğelerini kullanır.

## Doğrulama

```powershell
npm test
node tests/menu.browser.mjs
```

Menü tasarımında 185 Node testi ve toplam 407 sentetik Chrome kontrolü geçti. Bunların 40'ı yeni menüyü kapsar: ilk görünümün kaydırmadan sığması, sabit üst/alt alanlar, klavye gezinmesi, yardım ve uyarı bağlantıları, profil/maske sayıları, taslak ve önizleme koruma, üç platformun izin/alt tercih akışı, taşınan ölçüm kontrolleri, uzun raporlar ve ikinci kilit açma onayı. Boyut düzeltmesiyle menü kontrolleri 520 × 600 piksele güncellendi; 25 × 25, 320 × 480 ve 800 × 600 başlangıç pencerelerinde kök öğelerin sabit ölçülerini koruması da denetlenir.

Tarayıcı testleri yapay yanıtlarla geçici Chrome profillerinde çalışır. Gerçek uzantı penceresinde son kabul:
1. Uzantıyı yeniden yükleyin; açık WhatsApp ve toplantı sekmelerini yenileyin.
2. Üç sekmede gezinip kilit düğmesinin hep görünür kaldığını kontrol edin.
3. Hazır/Özel profiller arasında geçiş yapın; birkaç maskeyi değiştirin.
4. Sunumda metin yazıp başka sekmeye ve geri dönün; taslağı sonra önizleyip aynı geçişi deneyin.
5. Toplantı anahtarını ve katılım alt seçeneğini deneyin. Ölçümleri Yardım ve tanıdan açın.
6. Sunum kilidini uygulayın; ilk Kilidi aç tıklamasının yalnızca onay istediğini ve Vazgeç'in kilidi koruduğunu kontrol edin.

Menü içindeki sekme geçişi taslağı korur; Chrome'un açılır menüyü kapatması hâlâ taslağı temizler.
