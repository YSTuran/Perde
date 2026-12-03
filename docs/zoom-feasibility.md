# Zoom Web fizibilitesi — 0.4.0

## Durum

2 Aralık 2026: Zoom Web prototipi derlendi. Mevcut Meet ve kilit testleriyle birlikte 72 otomatik test geçti. Gerçek Zoom toplantısında paylaşım çağrısının kaynağı, katılım kontrolleri ve izleyiciye giden ilk kare henüz doğrulanmadı. Sentetik testler canlı kabul kanıtı değildir.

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

1. `chrome://extensions` üzerinden Perde'yi yeniden yükleyin; sürüm **0.4.0** olmalı. WhatsApp ve önceden açık Meet/Zoom sekmelerini yenileyin.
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
| Normal tarayıcı katılımı, paylaşım isteği | Canlı test bekliyor |
| Ev sahibi / katılımcı rolleri | Canlı test bekliyor |
| Hazırlık ve bekleme odasında yanlış kilit olmaması | Canlı test bekliyor |
| Katılımda önceden kilit ve manuel açmanın korunması | Canlı test bekliyor |
| Sekme / pencere / tüm ekran paylaşımı | Canlı test bekliyor |
| İptal, tarayıcıdan ve Zoom'dan durdurma | Canlı test bekliyor |
| Meet ile eşzamanlı kullanım | Canlı test bekliyor |
| İzleyici kaydında ilk kare dahil sıfır sızıntı | Canlı test bekliyor |

Test raporunda Chrome/OS sürümü, dil, rol, paylaşım kaynağı ve worker sıcak/soğuk durumu belirtilmelidir. İlk kare kabulünde sentetik WhatsApp içeriği ve ikinci cihaz kaydı kullanılır; desteklenecek her kaynak için en az üç tekrar ve kare kare inceleme gerekir. Sonuç alınmadan Zoom desteği doğrulanmış veya mağazaya hazır olarak ilan edilmez.

## Teknik dayanaklar

- [Zoom Web App başlangıç ve toplantı yolları](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0064261)
- [Zoom Web App mikrofon, kamera ve ekran paylaşımı izinleri](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0078476)
- [Tarayıcıdan katılma bağlantısı](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0067293)

Bu kaynaklar web uygulamasının kullanım akışını tarif eder. İçerik betiğimizin gerçek çağrı çerçevesine eriştiği ve kontrolleri tanıdığı canlı deneyle doğrulanacaktır.
