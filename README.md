# Perde

Perde, WhatsApp Web icin gunluk gizlilik ve ekran paylasimi korumasi saglamayi hedefleyen bir Chrome Manifest V3 eklentisidir.

Bu depo şu anda temel güvenlik iskeletini, Google Meet, Zoom Web ve Teams Web fizibilite prototiplerini içerir:

- Popup'tan manuel sunum kilidi
- Yalnizca kilitleyen Chrome klavye kisayolu
- Ayni profildeki WhatsApp Web sekmelerine merkezi durum yayini
- Yeni veya yenilenen belgede durum dogrulanana kadar opak baslangic perdesi
- Yanitsiz sekmeler icin acik dogrulama sonucu
- Kilidi acmadan once ikinci kullanici onayi
- Kullanıcı isteğiyle verilen Google Meet site izni
- Meet ekran paylaşımı girişiminde otomatik kilit sinyali
- Açık Meet sekmeleri için erken yükleme/yenileme doğrulaması
- Paylaşım isteğinde sadeleştirilmiş kilit yolu ve oturumluk zamanlama ölçümleri
- Google Meet altında varsayılan kapalı “Toplantıya katılırken de kilitle” seçeneği
- Zoom Web için ayrı isteğe bağlı izin, paylaşım kilidi, katılım alt seçeneği ve test ölçümleri
- Teams Web için bağımsız site izni, paylaşım/katılım kilidi ve ayrı test ölçümleri
- Seçili veya elle girilmiş düz metni önizleyip yalnızca hedef WhatsApp belgesinde gösterme
- Onaylı metin için 5 dakikalık süre, paylaşım bitişi ve belge yenilenmesinde boş perdeye dönüş

Google Meet desteği bir fizibilite prototipidir. Katılım kilidi ve durum denetimi, 2 Aralık 2026 tarihinde kullanıcının Türkçe Meet arayüzündeki canlı denemelerinde doğrulanmıştır; izleyici kaydının kare kare incelenmesiyle ilk kare güvenliği henüz doğrulanmamıştır. Zoom Web için 3 Aralık'ta alt çerçevedeki paylaşım ve katılım sinyalleri gözlenmiştir. Katılım düzeltmesi sonrası iki denemede 1/1 WhatsApp DOM onayı ve yaklaşık 4–5 ms ölçülmüş; önceki bir denemede kullanıcı perdeyi görmesine rağmen DOM onayı alınamamıştır. Teams Web'in 3 Aralık'taki ilk canlı denemesinde ana belgeden bir katılım ve iki paylaşım döngüsü gözlenmiştir. Beş kilit olayının tamamında 1/1 DOM onayı alınmış, katılımda yaklaşık 7 ms ölçülmüş ve iki paylaşım bitişinde kilit değişmemiştir. Onaylı mesaj görünümü 0.6.0'da eklendi; gerçek WhatsApp/toplantı kabulü bekliyor. Günlük maskeleme profilleri, PIN ve hareketsizlik sonraki aşamalardır.

Canlı Google Meet test adımları için [`docs/meet-feasibility.md`](docs/meet-feasibility.md) dosyasını kullanın.
Zoom Web kapsamı, izin gerekçesi ve canlı deneme adımları [`docs/zoom-feasibility.md`](docs/zoom-feasibility.md) dosyasındadır.
Teams Web için aynı bilgiler [`docs/teams-feasibility.md`](docs/teams-feasibility.md) dosyasındadır.
Onaylı metin kullanımı, saklama ve yeni izin gerekçesi, sınırlar ve canlı test adımları [`docs/approved-message.md`](docs/approved-message.md) dosyasındadır.

## Gereksinimler

- Node.js 20 veya daha yeni
- npm
- Google Chrome 116 veya daha yeni

## Kurulum

```powershell
npm install
npm run build
```

Ardindan Chrome'da:

1. `chrome://extensions` sayfasini acin.
2. **Gelistirici modu** secenegini etkinlestirin.
3. **Paketlenmemis oge yukle** secenegini secin.
4. Bu depodaki `dist` klasorunu gosterin.

Varsayilan kilitleme kisayolu Windows/Linux icin `Alt+Shift+L`, macOS icin `Command+Shift+L` olarak onerilir. Chrome cakisma nedeniyle kisayolu atamazsa `chrome://extensions/shortcuts` sayfasindan secilebilir.

## Komutlar

```powershell
npm run check
npm run build
npm test
```

## Klasorler

- `src/background`: Merkezi kilit durumu ve sekme koordinasyonu
- `src/content`: WhatsApp Web'e enjekte edilen guvenli perde
- `src/popup`: Eklenti popup davranisi
- `src/shared`: Saf durum gecisleri
- `public`: Manifest, popup HTML/CSS ve erken yuklenen perde CSS'i
- `tests`: Node yerlesik test kosucusuyla calisan birim testleri

## Guvenlik siniri

Bu sürüm yalnızca WhatsApp Web sayfasını kapatır. İşletim sistemi bildirimlerini, sesi, başka Chrome profillerini, yerel WhatsApp uygulamasını veya Chrome araç çubuğunu gizlemez. Google Meet otomasyonu deneysel olarak uygulanmıştır; izleyicide ilk kare koruması henüz doğrulanmamıştır. Güvenli kullanım için paylaşım öncesinde manuel kilit uygulanıp WhatsApp sekmelerindeki perde doğrulanmalıdır.

`0.6.0` güncellemesinden sonra uzantıyı yeniden yükleyip WhatsApp, Meet, Zoom Web ve Teams Web sekmelerini yenileyin. Popup'taki **Google Meet → Test ölçümleri**, **Zoom Web → Zoom test ölçümleri** ve **Teams Web → Teams test ölçümleri** alanları platform başına son 30 olayı oturum belleğinde tutar; DOM yanıt süresini gösterir, izleyiciye giden kareyi ölçmez.

`0.6.0`, **Onaylı mesaj** panelini ekler. Toplantıya katıldıktan sonra, paylaşımı başlatmadan önce hedef WhatsApp sekmesini seçin; seçili metni alın veya elle yapıştırın, **Önizle → Onayla ve göster** adımlarını tamamlayın. Metin yalnızca hedef belgede görünür, en geç 5 dakikada temizlenir. İlk paylaşım girişimi metni korur; yeni girişim veya algılanmış bitiş boş perdeye döner. Metin kalıcı depolamaya ve loglara yazılmaz. Yeni `alarms` izni süre sonunda temizleme içindir. Toplantı ayarları ve ölçümleri açılabilir bölümde bulunur. 114 otomatik test ve sentetik Chrome arayüz denemesi geçti; canlı kabul bekliyor.

`0.5.0`, Teams Web prototipini ve kullanıcının bildirdiği **Ayrıl** düğmesini ekler. Derleme ve 97 otomatik test geçmiştir. İlk canlı denemede katılım ve iki paylaşım döngüsü DOM onayıyla gözlenmiştir; izleyici görüntüsü ve ilk kare koruması henüz doğrulanmamıştır. Teams anahtarı açıldığında yalnızca `teams.microsoft.com`, `teams.live.com` ve `teams.cloud.microsoft` için izin istenir. İlk izin sonrasında Teams sekmesini yenileyin. Katılım alt seçeneği aynı görüşmede bir kez kilitler; paylaşım isteği yeniden kilitler, ayrılma ve bitiş perdeyi açmaz. Teams masaüstü uygulaması kapsam dışındadır.

`0.4.1`, Zoom'un Türkçe arayüzünde kullanıcı tarafından bildirilen **Bitiş** düğmesini katılım algılayıcısına ekler. Bu metnin düğme açıklaması veya görünür metin olarak kullanılması test edilmiştir. 73 otomatik test geçmiştir. Kullanıcı düzeltme sonrası toplantıya girişte kilitlenmeyi tekrarlı olarak gözlemlemiştir; başarılı ve onaysız denemeler fizibilite notlarında ayrı tutulur.

**Zoom Web** varsayılan kapalıdır. Açıldığında yalnızca `zoom.us` ve alt alanları için isteğe bağlı izin istenir; Meet izni ve ayarları değişmez. İlk izin verildikten sonra önceden açık Zoom Web sekmesini yenileyin. Katılım alt seçeneği tanınan görüşmede bir kez kilitler; manuel açmadan sonra aynı katılım yeniden kilitlemez. Paylaşım isteği tekrar kilitler; iptal ve bitiş perdeyi açmaz. Bu otomasyon Zoom masaüstü uygulamasını kapsamaz.

**Toplantıya katılırken de kilitle** yalnızca Google Meet otomatik koruması açıkken etkinleştirilebilir. Ana seçenek kapatılırsa alt tercih saklanır ve mevcut perde korunur. Katılım, TR/EN arayüzde görünür görüşmeden ayrılma ve görüşme araçları üzerinden algılanır; ana sayfa ve kamera hazırlığı katılım sayılmaz. Bilinmeyen arayüzlerde **Durumu denetle** katılımın doğrulanamadığını bildirir. Katılım kilidi her katılımda bir kez uygulanır; manuel açmadan sonra aynı katılımın arayüz değişiklikleri tekrar kilitlemez. Paylaşım isteği yine kilitler.

Katılım seçeneği görüşme sırasında açılırsa tanınan mevcut katılım için de bir kez kilit uygulanır. Sayfa yenileme veya toplantıdan çıkıp yeniden katılma yeni bir katılım sayılır. Kullanıcının paylaştığı beş canlı katılım kaydının tamamında 1/1 WhatsApp sekmesi DOM onayı vermiş, sinyalden son DOM uygulamasına kadar yaklaşık 3–4 ms ölçülmüştür. Ayrıntılı sonuçlar ve test kapsamı fizibilite yönergesindedir.

`0.3.1`, kullanıcının canlı arayüzde bildirdiği **Görüşmeden çık** metnini de tanır. **Durumu denetle** ilerlemeyi ve tamamlanma saatini gösterir; katılım gözlemcisinin yanıt vermemesi, kontrollerin tanınmaması, kilidin beklenmesi ve doğrulanamaması ayrı bildirilir. Denetim kilit yanıtını sınırlı süre bekler, ardından güncel koruma durumunu okur. Kullanıcı, katılım kilidini, manuel açmadan sonra tekrar kilitlenmemeyi, yeniden katılımda kilitlenmeyi, erken kilitli paylaşım önizlemesini ve denetleme düğmesini sorunsuz denediğini doğrulamıştır.

