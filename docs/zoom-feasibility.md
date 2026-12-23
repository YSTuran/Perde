# Zoom Web fizibilitesi — 0.4.1

## Durum

2 Aralık 2026: 0.4.0 prototipi derlendi ve 72 otomatik test geçti. 3 Aralık'ta kullanıcı, Zoom alt çerçevesinden paylaşım sinyallerinin geldiğini gösteren kayıtları paylaştı. Katılım kontrolleri tanınmadığı için erken kilit çalışmadı; kullanıcının bildirdiği “Bitiş” düğmesi algılayıcıda eksikti. 0.4.1 bu metni tanır ve 73 otomatik testten geçmiştir. Düzeltme sonrasında üç canlı katılım sinyali kaydedildi; son ikisinde 1/1 WhatsApp DOM onayı geldi. İlkinde kullanıcı perdeyi gördüğünü bildirdi ancak DOM onayı alınamadı. İzleyicide ilk kare koruması henüz doğrulanmadı.

## Çalışma biçimi

- Popup'ta Meet'ten bağımsız **Zoom Web** anahtarı bulunur; varsayılan kapalıdır.
- Altındaki **Toplantıya katılırken de kilitle** seçeneği de varsayılan kapalıdır. Ana seçenek kapatıldığında tercih saklanır, mevcut perde korunur.
- Paylaşım isteği ve yakalamanın başlaması WhatsApp sekmelerine merkezi kilit uygular. İptal, hata, bitiş ve entegrasyonun kapatılması kilidi açmaz.
- Katılım, görünür ayrılma/sonlandırma kontrolü, bir ses/video kontrolü ve bir katılımcı/sohbet/paylaşım kontrolü birlikte tanınınca algılanır. Bu kontrollerin TR/EN örnekleri test edilmiştir; gerçek Zoom etiketleri hesap, rol ve dil için ayrıca doğrulanmalıdır.
- Ana sayfa ve tanınan katılım hazırlığı kilitlemez. Yalnızca ayrılma ve ses düğmeleri olan bekleme odası örneği katılım sayılmaz. Tanınmayan durumda uyarı verilir.
- Her tanınmış katılımda bir kez kilitlenir. Manuel açmadan sonra araç çubuğunun değişmesi veya durum denetimi yeniden kilitlemez. Olumlu ayrılma/yeniden katılma belirtisi 600 ms sürerse, yeni oda yoluna gidilirse veya belge yenilenirse yeni katılım oluşabilir.
- **Durumu denetle**, sürmekte olan kilit yanıtını sınırlı süre bekler; işlem ilerlemesini ve bitiş saatini gösterir. Güncel WhatsApp durumu ardından okunur.
- **Zoom test ölçümleri**, yalnızca Zoom'a ait son 30 olayı gösterir. Meet ölçümlerini temizlemez. Kaynak ana belge/alt çerçeve bilgisi bir enum olarak eklenir.

## İzin ve uygulama sınırı

İsteğe bağlı site izni yalnızca `https://*.zoom.us/*` içindir. Anahtar kullanıcı tarafından açılmadan istenmez. Zoom'un uygulama ve bölgesel/kurumsal alt alanlarını kapsar; bütün siteler izni eklenmemiştir.

İzin kapsamından daha dar olan içerik betiği eşleşmeleri:

- `https://app.zoom.us/*`: uygulama kabuğunu erken yakalamak için.
- `https://*.zoom.us/wc`
- `https://*.zoom.us/wc/*`

Yakalama sinyalleri yalnızca `/wc` toplantı yollarında üretilir ve worker bu yolu yeniden doğrular. HTTPS dışı, benzer görünen yabancı alanlar, başka platform adına gönderilen sinyaller ve Zoom dışındaki üst sayfalara gömülü çerçeveler reddedilir. `zoomgov.com`, başka SDK siteleri, Zoom masaüstü uygulaması ve eşleşmeyen yeni Zoom yolları kapsam dışındadır.

Hem ana belge hem eşleşen alt çerçeveler için document_start betikleri kaydedilir. İzole köprü yalnızca olay türü, geçici girişim kimliği ve zamanı aktarır. Ana dünyadan gelen mesajlar katılım olayı veya kilit açma yetkisi vermez. Sayfa içeriği, toplantı adresi, kişi bilgisi, görüntü ve ses kaydedilmez.

Köprü, yakalama gözlemcisinin yüklendiğini sorgular; sekme kimliği tek başına hazır sayılmaz. Durum sorgusu geçerli belge kimliğine yöneltilir. Oturumluk belge/çerçeve kimlikleri yalnızca yönlendirme ve tekilleştirme için tutulur; ölçüm raporuna girmez. Köprü yanıtı, gerçek Zoom paylaşım akışının bu belgedeki API'yi kullandığını veya izleyici karesinin korunduğunu kanıtlamaz.

Orijinal getDisplayMedia çağrısı worker yanıtını beklemez. Alıcı, argümanlar, orijinal Promise, stream ve hata korunur. Gözlemci hatası Zoom'un yakalama isteğini bozmamalıdır. Tarayıcı seçicisi perdeyi beklemediği için, Meet'te olduğu gibi otomatik paylaşım sinyali önizlemede sıfır sızıntı garantisi vermez; katılımda önceden kilit ayrıca denenir.

## İlk canlı deneme

1. `chrome://extensions` üzerinden Perde'yi yeniden yükleyin; sürüm **0.4.1** olmalı. WhatsApp ve önceden açık Meet/Zoom sekmelerini yenileyin.
2. Popup'ta **Zoom Web** anahtarını açıp Zoom site iznini verin. İzin verildikten sonra açık Zoom Web sekmesini bir kez daha yenileyin. [Zoom Web App](https://app.zoom.us/wc) üzerinden tarayıcıda toplantıya katılın.
3. Önce katılım alt seçeneğini kapalı tutun. WhatsApp kilidini manuel açın; **Zoom test ölçümleri → Temizle** yapıp popup'ı kapatın.
4. Zoom'un kendi ekran paylaşım düğmesine basın. WhatsApp kilitlenmeli. Seçiciyi iptal ettiğinizde perde korunmalı. Ölçümlerde **Paylaşım isteği**, ardından **İptal / hata** beklenir.
5. Tekrar paylaşın; başladıktan sonra durdurun. Perde korunmalı. **Yakalama başladı** olayını ve mümkünse **Yakalama bitti** olayını kontrol edin. Zoom'un track.stop yolunda ended olayı gelmeyebilir; eksik bitiş kilidi açmaz.
6. Katılım alt seçeneğini açın. Tanınan mevcut görüşmede bir kez kilit uygulanmalı. Sonra toplantıdan ayrılın, kilidi manuel açın ve tekrar katılın. Paylaşım düğmesine basmadan kilitlenmeli.
7. Toplantıdayken kilidi manuel açın. Ses/video ve arayüz değişiklikleri yeniden kilitlememeli. Yeni paylaşım isteği ise kilitlemeli.
8. **Durumu denetle** sonucunu ve **Zoom test ölçümleri** kayıtlarını kontrol edin. İki otomasyon anahtarının ayarları ve ölçümleri birbirinden bağımsız kalmalı.
9. Katılımda kilitlenmiş ekranla paylaşım seçicisini açın; önizleme ve ikinci cihazdaki alıcı görüntüsünü ayrı inceleyin.
10. Kısa Meet tekrarında katılım kilidi ve paylaşım isteği hâlâ çalışmalı. Meet ve Zoom aynı anda açıkken birinin bitmesi perdeyi açmamalı.

Katılım tanınmazsa ekrandaki uyarıyı, arayüz dilini ve çıkış/ses/paylaşım düğmelerinin açıklamalarını not edin. Paylaşım sinyali gelmezse sadece görünen alan adını ve yolun `/wc/` ile başlayıp başlamadığını belirtin; toplantı kodunu, parolayı veya tam bağlantıyı paylaşmayın.

## Kabul kaydı

| Akış | Durum |
|---|---|
| Paylaşım isteği ve çağrı kaynağı | Kullanıcı denemesinde alt çerçeveden üç istek, her birinde 1/1 DOM onayı |
| Ev sahibi / katılımcı rolleri | Canlı test bekliyor |
| Hazırlık ve bekleme odasında yanlış kilit olmaması | Canlı test bekliyor |
| Katılımda önceden kilit | 0.4.1 sonrası üç katılım algılandı; ikisi 1/1 DOM onaylı, ilkinde perde gözlendi ancak onay alınamadı |
| Zoom'da manuel açmadan sonra tekrar kilitlenmeme | Otomatik test geçti; canlı sonuç ayrıca bildirilmedi |
| Sekme / pencere / tüm ekran paylaşımı | Sekme ve pencere paylaşımında üçer tekrar geçti. Tüm ekran denemesi yapıldı. Normal seçim, hızlı seçim ve durdurulmuş worker için izleyicide görülen sızıntı karesi sayıları henüz bildirilmedi. |
| İptal, tarayıcıdan ve Zoom'dan durdurma | Paylaşılan iki iptal ve bir bitiş kaydında kilit değişmedi; tüm durdurma yolları ayrı doğrulanmadı |
| Meet ile eşzamanlı kullanım | Aynı Chrome profilinde iki paylaşım etkinken Meet sekmesi kapatıldı. Zoom paylaşımı sürdü, izleyici yalnızca yeşil perdeyi gördü ve yerel WhatsApp sekmesi kilitli kaldı. [T06 kabul kaydı](kabul-matrisi.md) |
| İzleyici kaydında ilk kare dahil sıfır sızıntı | Sekme ve pencere paylaşımında normal seçim, hızlı seçim ve durdurulmuş worker ile başlayan denemelerin her birinde 0 kare. [T04 kabul matrisi](kabul-matrisi.md) |

Test raporunda Chrome/OS sürümü, dil, rol, paylaşım kaynağı ve worker sıcak/soğuk durumu belirtilmelidir. İlk kare kabulünde sentetik WhatsApp içeriği ve ikinci cihaz kaydı kullanılır; desteklenecek her kaynak için en az üç tekrar ve kare kare inceleme gerekir. Sonuç alınmadan Zoom desteği doğrulanmış veya mağazaya hazır olarak ilan edilmez.

## 3 Aralık 2026 — kullanıcı ölçümleri ve katılım düzeltmesi

Kayıtlardaki üç paylaşım isteği de alt çerçeveden geldi. Saatler kayıtlardaki UTC saatidir; süreler sinyalin üretilmesinden sonrasını ölçer.

| Paylaşım isteği (UTC) | Sinyal → worker | Sinyal → son DOM uygulaması | DOM onayı |
|---|---|---|---|
| 06:10:39.791 | yaklaşık 454 ms | yaklaşık 471 ms | 1/1 |
| 06:26:20.101 | yaklaşık 327 ms | yaklaşık 339 ms | 1/1 |
| 06:28:29.827 | yaklaşık 400 ms | yaklaşık 413 ms | 1/1 |

06:28:34.731 UTC yakalama başlangıcında da 1/1 DOM onayı ve yaklaşık 58 ms sinyal → son DOM uygulaması ölçüldü. 06:10:54.452 ve 06:26:24.528 iptal/hata olaylarında, ayrıca 06:28:38.067 yakalama bitişinde kilit değişmedi.

Kullanıcı, önceden kilit uygulanmadan açılan paylaşım seçicisinde WhatsApp'ın kısa süre göründüğünü bildirdi. Katılım alt seçeneği açıkken ise “görüşme kontrolleri tanınamadı” uyarısı aldı ve WhatsApp açık kaldı. Bildirilen çıkış kontrolü **Bitiş**, 0.4.0 eşleştirme listesinde bulunmuyordu.

0.4.1'de bu karşılık eklendi. Testler aria-label, görünür metin ve title üzerinden eşleşmeyi, gizli/eksik kontrol kümelerinin katılım sayılmamasını ve aynı katılımda tekrar kilit gönderilmemesini kapsar. Ses ve paylaşım kontrollerinin test örnekleri sentetiktir; kullanıcı bu iki metni henüz ayrıca bildirmedi.

### 0.4.1 sonrası katılım tekrarları

Kullanıcı düzeltmeden sonra birkaç denemede düzgün çalıştığını gözlemlediğini bildirdi ve aşağıdaki katılım kayıtlarını paylaştı. Üçünün de sinyal kaynağı alt çerçeve, sinyal → worker süresi yaklaşık 1 ms idi. Saatler UTC'dir.

| Katılım zamanı | DOM onayı | Sinyal → son DOM uygulaması | Sonuç |
|---|---|---|---|
| 06:42:44.083 | 0/1 | Ölçülemedi | Geçerli sekme onayı alınamadı; kullanıcı perdeyi gördüğünü ayrıca bildirdi |
| 06:43:31.307 | 1/1 | yaklaşık 5 ms | Sorgulanan WhatsApp sekmesi DOM onayı verdi |
| 06:44:18.274 | 1/1 | yaklaşık 4 ms | Sorgulanan WhatsApp sekmesi DOM onayı verdi |

İlk denemede kilit durumu kaydedildi; yayın doğrulaması yaklaşık 2 ms içinde onaysız tamamlandı. Kodun normal yanıt bekleme sınırı 1500 ms olduğundan bu kayıt uzun bir zaman aşımına işaret etmiyor. Kullanıcının perdeyi görmesi ile worker'ın geçerli belge/revizyon yanıtı alması ayrı gözlemlerdir. Mevcut kayıt, mesaj kanalı hatası, kullanılamayan sekme veya geçersiz yanıt nedenlerini ayıramıyor; kesin neden belirlenmedi.

“Bitiş” düzeltmesi kullanıcının denediği arayüzde katılım sinyalini üretmiş ve iki sonraki denemede perde uygulaması doğrulanmıştır. İlk 0/1 kaydı başarılı DOM onayı olarak sayılmaz. Bu sonuçlar tüm Zoom rollerini, paylaşım kaynaklarını veya izleyiciye ulaşan ilk kareyi doğrulamaz.

## Teknik dayanaklar

- [Zoom Web App başlangıç ve toplantı yolları](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0064261)
- [Zoom Web App mikrofon, kamera ve ekran paylaşımı izinleri](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0078476)
- [Tarayıcıdan katılma bağlantısı](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0067293)

Bu kaynaklar web uygulamasının kullanım akışını tarif eder. Gerçek çağrı kaynağı ve düzeltme sonrası katılım sinyali kullanıcının denemesinde alt çerçeve olarak gözlenmiştir; doğrulanan kapsam yukarıdaki kayıtlarla sınırlıdır.
