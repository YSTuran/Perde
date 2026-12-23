# Teams Web fizibilitesi — 0.5.0

## Durum

3 Aralık 2026: prototip, Zoom çalışmasının mevcut commit'inden ayrılan `feat/teams-feasibility` branch'inde eklendi. `npm test` ile derleme ve toplam 97 otomatik test geçti. Kullanıcının bildirdiği Türkçe çıkış düğmesi **Ayrıl**, katılım algılayıcısında baştan desteklenir.

3 Aralık'taki ilk canlı denemede kullanıcı sorunsuz çalıştığını bildirdi. Paylaşılan kayıtlarda ana belgeden bir katılım ve iki paylaşım döngüsü gözlendi: katılım, iki paylaşım isteği ve iki yakalama başlangıcının tamamında 1/1 WhatsApp DOM onayı alındı; iki yakalama bitişinde kilit değişmedi. Katılımda sinyalden son DOM uygulamasına yaklaşık 7 ms ölçüldü.

Otomatik testlerdeki düğme kümeleri sentetiktir; canlı kayıt bütün etiket varyantlarını, hesapları, rolleri ve paylaşım kaynaklarını doğrulamaz. Sonraki izleyici denemelerinin kaynak bazında sonuçları aşağıdaki kabul kaydında yer alıyor.

## Çalışma biçimi

- Meet ve Zoom'dan bağımsız **Teams Web** anahtarı ve **Toplantıya katılırken de kilitle** alt seçeneği bulunur. İkisi de varsayılan kapalıdır.
- Paylaşım isteği ve yakalama başlangıcı merkezi WhatsApp kilidini uygular. İptal, hata, paylaşım bitişi, toplantıdan ayrılma ve otomasyonu kapatma perdeyi açmaz.
- Katılım için görünür ayrılma düğmesi, mikrofon/kamera kontrolü ve paylaşım/katılımcı/sohbet kontrolü birlikte aranır. “Ayrıl”, “Toplantıdan ayrıl” ve “Leave” gibi TR/EN karşılıklar tanınır. Tek başına “Ayrıl” yeterli değildir.
- Hazırlık ekranındaki “Şimdi katıl” / “Join now” katılım sayılmaz. Eksik veya tanınmayan kontroller doğrulanmış katılım olarak gösterilmez.
- Aynı tanınmış katılımda bir kez kilit uygulanır. Sonraki manuel açma, durum denetimi, araç çubuğu değişimi veya Teams içinde gezinme tarafından geri alınmaz. Yeni paylaşım isteği yine kilitler.
- Yeni belge veya en az 600 ms süren olumlu ayrılma/yeniden katılma ekranından sonra yeni katılım bir kez kilitlenebilir. Kaybolan araç çubuğu ya da yalnızca URL yolu değişimi yeni katılım sayılmaz.
- Alt seçenek görüşme sırasında açılırsa tanınan katılım için bir kez çalışır. Ana seçenek kapatılınca alt tercih ve mevcut perde korunur.
- **Durumu denetle**, ilerleme ve tamamlanma saatini gösterir. Yanıtsız gözlemci, tanınmayan kontroller, bekleyen kilit ve onaysız kilit ayrı bildirilir; ardından güncel WhatsApp durumu okunur.

## İzin ve uygulama sınırı

Kullanıcı Teams anahtarını açınca yalnızca şu üç site için isteğe bağlı izin istenir:

- `https://teams.microsoft.com/*`
- `https://teams.live.com/*`
- `https://teams.cloud.microsoft/*`

Bütün Microsoft sitelerine veya bütün web'e izin verilmez. Meet ve Zoom izinleri, ayarları ve ölçümleri bağımsız kalır. Üç izinden biri kaldırılırsa Teams otomasyonu kapatılır; mevcut WhatsApp kilidi değişmez.

İçerik betikleri bu adreslerde ana belge ve eşleşen alt çerçevelere `document_start` aşamasında kaydedilir. Worker hem çerçevenin hem üst sekmenin izin verilen Teams adresinde olduğunu ve belgenin etkinliğini doğrular. Başka sitelere gömülü Teams, farklı SDK siteleri, izin listesi dışındaki çerçeveler ve masaüstü Teams kapsam dışındadır.

Teams tek sayfalı uygulama olduğundan Zoom'daki `/wc/` yol koşulu kullanılmaz. İzin verilen sitelerdeki yerel `getDisplayMedia` çağrıları gözlenir. İlk canlı denemede iki paylaşım döngüsünün sinyalleri ana belgedeki gözlemciden gelmiştir; diğer hesaplar ve çerçeve düzenleri ayrıca denenmelidir.

Çağrı worker'ı beklemez; alıcı, argümanlar, orijinal Promise, stream ve hata korunur. Dolayısıyla paylaşım seçicisinde ilk kare güvenliği garanti edilmez. İlk canlı katılımda kilit için DOM onayı alınmıştır; önizleme ve izleyici görüntüsü ayrıca kontrol edilmelidir. DOM onayı, görüntünün çizildiği veya izleyiciye ulaştığı anı ölçmez.

**Teams test ölçümleri** son 30 olayı yalnızca tarayıcı oturumunda tutar. Olay türü, zamanlama, doğrulama sayıları ve ana belge/alt çerçeve ayrımı kaydedilir. Toplantı bağlantısı, kodu, kişi bilgisi, mesaj, ses ve görüntü kaydedilmez. Geçici belge/çerçeve kimlikleri yalnızca yönlendirme ve tekilleştirme için kullanılır; raporda görünmez. Sayfa köprüsü katılım olayı veya kilit açma komutu gönderemez.

## İlk canlı deneme

1. `chrome://extensions` üzerinden Perde'yi yenileyin; sürüm **0.5.0** olmalı. WhatsApp, Meet ve Zoom sekmelerini de yenileyin.
2. Popup'ta **Teams Web** anahtarını açıp site iznini verin. Önceden açık Teams Web sekmesini bu izinden sonra yenileyin. Toplantıya tarayıcıdan devam edin.
3. **Toplantıya katılırken de kilitle** açıkken WhatsApp kilidini manuel açın. Hazırlık ekranı kilitlememeli; toplantıya katılınca paylaşım yapmadan perde gelmeli.
4. **Durumu denetle** sonucuna ve **Teams test ölçümleri → Toplantıya katılım** kaydına bakın. Açık WhatsApp sekmesi varsa DOM onayı beklenir; 0/1 veya ölçülemeyen yanıt başarılı doğrulama sayılmaz.
5. Aynı görüşmedeyken kilidi manuel açın. Ses/kamera düğmelerini değiştirip durumu tekrar denetleyin; yeniden kilitlememeli. Yeni paylaşım isteği ise kilitlemeli.
6. **Ayrıl** ile çıkın. Çıkış perdeyi açmamalı. Kilidi manuel açıp yeniden katılınca tekrar kilitlenmeli. En az üç tekrar yapın.
7. Katılım alt seçeneğini kapatın; kilidi manuel açın ve Teams'in paylaşım düğmesine basın. Paylaşım isteğinde kilitlenmeli. Seçiciyi iptal edin, ardından tekrar paylaşarak durdurmayı deneyin; her iki durumda da perde kalmalı.
8. Önceden kilitli halde paylaşım seçicisini açın. Paylaşanın önizlemesini ve ikinci cihazdaki alıcı görüntüsünü ayrı değerlendirin. Sekme, pencere ve tüm ekran kaynaklarını ayrı deneyin.
9. Ana Teams seçeneğini kapatıp açın; alt tercih korunmalı. Meet/Zoom ayarları değişmemeli. Birden fazla platform açıkken birinin bitişi perdeyi açmamalı.

Sonuç paylaşırken popup uyarısını ve Teams ölçümlerini ekleyin. Katılım tanınmazsa mikrofon/kamera ve paylaşım/katılımcı düğmelerinin tam metnini veya açıklamasını belirtin. Toplantı bağlantısı ve kodu gerekli değildir.

## Kabul kaydı

| Akış | Otomatik test | Canlı durum |
|---|---|---|
| Ayrıl metni, açıklama ve başlık eşleşmesi | Geçti | Kullanıcının arayüzünde katılım algılandı; ayrı etiket varyantları denenmedi |
| Hazırlık, bekleme ve eksik/gizli kontroller | Sentetik örnekler geçti | Bekliyor |
| Katılımda kilit, manuel açmaya saygı ve yeniden katılım | Geçti | Bir katılımda 1/1 DOM onayı, yaklaşık 7 ms; diğer iki davranış için ayrı sonuç bildirilmedi |
| Paylaşım isteği, başlangıç, iptal ve bitiş | API benzetimi geçti | İki istek ve iki başlangıçta 1/1 DOM onayı alındı. İki bitişte kilit korundu. Kullanıcı seçiciyi iptal ettiğinde de yeşil perdenin kaldığını doğruladı. İptal denemesinin olay sırası ayrıca bildirilmedi. |
| İzin, ana/alt çerçeve ve yabancı gönderici denetimi | Geçti | Ana belgeden sinyaller gözlendi; diğer senaryolar bekliyor |
| Meet/Zoom ile bağımsız ayarlar ve mesaj yönlendirmesi | Geçti | Bekliyor |
| Durumu denetle ve ölçüm temizleme | Geçti | Bekliyor |
| İzleyicide ilk kare dahil koruma | DOM testiyle ölçülemez | Sekme paylaşımında kullanıcı yalnızca perde gördüğünü bildirdi. Sekmenin koşul bazında kare sayıları ve katılım türü belirtilmedi. Pencere ve tüm ekran paylaşımlarında izleyici ilk kareden itibaren yalnızca yeşil perde gördü. Normal seçim, hızlı seçim ve durdurulmuş worker için pencere paylaşımında 0/0/0, tüm ekran paylaşımında 0/0/0 sızıntı karesi bildirildi. [T04 kabul matrisi](kabul-matrisi.md) |

## 3 Aralık 2026 — ilk canlı deneme kayıtları

Kullanıcı, gözlemlediği kadarıyla sorunsuz çalıştığını bildirdi. Aşağıdaki zamanlar paylaşılan kayıtlardaki UTC saatleridir (Türkiye saati UTC+3). Bütün olayların sinyal kaynağı **ana belge** olarak kaydedildi.

| Olay zamanı (UTC) | Olay | Sinyal → worker | Sinyal → son DOM uygulaması | DOM onayı |
|---|---|---|---|---|
| 09:52:09.336 | Toplantıya katılım | yaklaşık 2 ms | yaklaşık 7 ms | 1/1 |
| 09:52:23.531 | Paylaşım isteği | yaklaşık 315 ms | yaklaşık 324 ms | 1/1 |
| 09:52:27.680 | Yakalama başladı | yaklaşık 26 ms | yaklaşık 62 ms | 1/1 |
| 09:52:36.610 | Paylaşım isteği | yaklaşık 259 ms | yaklaşık 269 ms | 1/1 |
| 09:52:41.127 | Yakalama başladı | yaklaşık 24 ms | yaklaşık 52 ms | 1/1 |

09:52:30.052 ve 09:52:44.725 UTC yakalama bitişlerinde **kilit değişmedi**. Sinyal → worker süreleri sırasıyla yaklaşık 51 ve 90 ms idi.

Beş kilit olayının tamamı sorgulanan WhatsApp sekmesinden DOM onayı aldı; bu kayıtlarda eksik onay veya hata görünmüyor. İki paylaşım isteğinde gecikmenin büyük kısmı sinyalin worker'a ulaşmasından önce ölçülmüş (315/324 ms ve 259/269 ms); bu kayıtlar gecikmenin nedenini belirlemez.

Katılım sinyali ilk paylaşım isteğinden önce onaylanmıştır. Bu gözlem erken kilit yaklaşımını destekler; arada manuel açma olup olmadığını, seçici önizlemesini veya izleyiciye ulaşan kareleri günlük tek başına göstermez. Genel “sorunsuz çalışıyor” bildirimi, ayrı sonucu olmayan kabul senaryolarının tamamı geçti şeklinde yorumlanmamıştır.

## Teknik dayanaklar

- [Microsoft: Teams toplantısına tarayıcıdan katılma](https://support.microsoft.com/en-gb/teams/meetings/join-a-meeting-without-an-account-in-microsoft-teams)
- [Microsoft: Türkçe toplantı kontrolleri ve Ayrıl düğmesi](https://support.microsoft.com/tr-tr/teams/personal/meetings-calls/what-can-i-do-during-a-meeting-in-microsoft-teams-personal)
- [Microsoft 365: Teams web adresleri](https://learn.microsoft.com/en-us/microsoft-365/enterprise/urls-and-ip-address-ranges?view=o365-worldwide)
- [Microsoft: teams.cloud.microsoft adresine geçiş](https://learn.microsoft.com/en-us/ecdn/how-to/configure-local-network-access-policy)
- [Microsoft: kişisel Teams web uygulaması teams.live.com](https://support.microsoft.com/en-au/teams/platform/outlook-error-creating-teams-meeting-sorry-you-need-to-sign-out-of-teams-and-sign-in-again-before-yo)

Kaynaklar adresleri ve kullanıcı akışını destekler. DOM etiketlerinin her sürümde aynı kalacağını, yakalamanın hangi çerçevede gerçekleşeceğini veya ilk kare korumasını kanıtlamaz.
