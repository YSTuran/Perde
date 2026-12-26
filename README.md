# Perde

Perde, WhatsApp Web icin gunluk gizlilik ve ekran paylasimi korumasi saglamayi hedefleyen bir Chrome Manifest V3 eklentisidir.

Bu depo temel güvenlik iskeletini, Google Meet/Zoom Web/Teams Web fizibilitelerini, onaylı mesajı ve liste, konuşma başlığı, mesaj metni, medya, yazma alanı, arama ve bilgi panelleri için günlük gizlilik prototipini içerir:

- Gizlilik, Sunum ve Toplantılar sekmeleri; sabit kilit düğmesi ve Yardım ve tanı bölümü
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
- Kapalı, Ortak alan, Özel ve Yoğun gizlilik günlük profilleri; sohbet listesindeki isim, avatar ve son mesaj maskeleri
- Açık konuşma başlığı için bağımsız isim/alt bilgi ve profil fotoğrafı maskeleri; eski özel tercihleri koruyan şema geçişi
- Açık konuşmada bağımsız mesaj metni maskesi; alıntı, gönderen ve bağlantı yazılarının gizlenmesi
- Medya içeren mesajlar, açıklamalar, dosya kartları ve açılan görüntüleyici için bağımsız opak maske
- Yazma alanındaki taslak için bağımsız maske; yazma, düzenleme ve gönderme korunur
- Genel arama ve konuşma içi aramada bağımsız sorgu/sonuç maskesi; yazma, temizleme ve tanınan sonuç seçimi korunur
- Kişi/grup bilgi panelleri ve ilgili pencerelerde bağımsız opak maske; yalnızca tanınan kapat/geri kontrolleri kullanılabilir
- Liste, başlık, mesaj, medya, yazma, arama ve bilgi panelleri için ayrı doğrulama; tanınmayan alanların gizlenmesi
- Tanınmayan satırlar/liste ve yanıtsız sekmeler için açık uyarı ve günlük profili kapatarak kurtarma

Google Meet desteği bir fizibilite prototipidir. Katılım kilidi ve durum denetimi, 2 Aralık 2026 tarihinde kullanıcının Türkçe Meet arayüzündeki canlı denemelerinde doğrulanmıştır; o denemelerde izleyiciye ulaşan ilk kare ayrıca ölçülmemişti. Zoom Web için 3 Aralık'ta alt çerçevedeki paylaşım ve katılım sinyalleri gözlenmiştir. Katılım düzeltmesi sonrası iki denemede 1/1 WhatsApp DOM onayı ve yaklaşık 4–5 ms ölçülmüş; önceki bir denemede kullanıcı perdeyi görmesine rağmen DOM onayı alınamamıştır. Teams Web'in 3 Aralık'taki ilk canlı denemesinde ana belgeden bir katılım ve iki paylaşım döngüsü gözlenmiştir. Beş kilit olayının tamamında 1/1 DOM onayı alınmış, katılımda yaklaşık 7 ms ölçülmüş ve iki paylaşım bitişinde kilit değişmemiştir. Onaylı mesaj görünümü 0.6.0'da eklendi; kullanıcı 4 Aralık'ta paylaşımda görünmesini ve bitişte boş perdeye dönmesini gözledi. Sonraki denemelerin sonuçları aşağıdaki kabul matrisinde yer alır. 0.7.x sonrası kullanıcı canlı kontrollerinde sorun bildirmedi. 0.8.2 sonrası kullanıcı başlık maskelerinin çalıştığını, 0.8.3 sonrası hata kaydının tekrarlanmadığını bildirdi. Kullanıcı 0.9.0 mesaj metni maskesinin canlı denemede düzgün çalıştığını bildirdi. Kullanıcı 0.10.0 medya maskesinin canlı denemede sorunsuz çalıştığını bildirdi. Kullanıcı 0.11.0 yazma alanı maskesinin de sorunsuz çalıştığını bildirdi. Kullanıcı 0.12.0 arama maskesinde de sorun gözlemlemediğini bildirdi. 0.13.0 bilgi paneli maskesini, 0.14.0 tüm günlük maskeleri birlikte açan Yoğun gizlilik profilini ekledi. Hareketsizlik kilidi ve isteğe bağlı yerel PIN aşağıda açıklanmıştır.

Canlı Google Meet test adımları için [`docs/meet-feasibility.md`](docs/meet-feasibility.md) dosyasını kullanın.
Zoom Web kapsamı, izin gerekçesi ve canlı deneme adımları [`docs/zoom-feasibility.md`](docs/zoom-feasibility.md) dosyasındadır.
Teams Web için aynı bilgiler [`docs/teams-feasibility.md`](docs/teams-feasibility.md) dosyasındadır.
Onaylı metin kullanımı, saklama ve yeni izin gerekçesi, sınırlar ve canlı test adımları [`docs/approved-message.md`](docs/approved-message.md) dosyasındadır.

Mesaj maskesi kapsamı ve deneme adımları [`docs/message-privacy.md`](docs/message-privacy.md) dosyasındadır.

Medya maskesinin kapsamı ve canlı denemesi [`docs/media-privacy.md`](docs/media-privacy.md) dosyasındadır.

Yazma alanı maskesi, sınırları ve canlı denemesi [`docs/composer-privacy.md`](docs/composer-privacy.md) dosyasındadır.

Arama maskesinin kapsamı ve canlı denemesi [`docs/search-privacy.md`](docs/search-privacy.md) dosyasındadır.

Bilgi paneli maskesinin kapsamı ve canlı denemesi [`docs/panel-privacy.md`](docs/panel-privacy.md) dosyasındadır.

Günlük profil kapsamı, DOM uyumluluğu, kurtarma ve canlı test adımları [`docs/daily-privacy.md`](docs/daily-privacy.md) dosyasındadır.

0.7.1'deki altı P1 düzeltmesi, regresyon testleri ve canlı tekrar adımları [`docs/p1-fixes.md`](docs/p1-fixes.md) dosyasındadır.

0.7.2'deki üç P2 düzeltmesi ve canlı tekrar adımları [`docs/p2-fixes.md`](docs/p2-fixes.md) dosyasındadır.

0.15.0 tesliminde 14 test kabul edildi, 2 test kısmi kaldı ve 1 test atlandı. Test edilen paylaşım akışları ve kapsam sınırları [T01–T17 kabul matrisinde](docs/kabul-matrisi.md) yer alır.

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

## Geçici gösterim ve hareketsizlik kilidi

Günlük maskeler açıkken WhatsApp sayfasındaki **Geçici göster** düğmesinden bir öğe seçilebilir. **Basılı tut** düğmesini fareyle veya klavyede Boşluk ya da Enter ile basılı tutunca yerel önizleme görünür. Bırakınca, odak kaybolunca, öğe değişince veya en geç 8 saniye sonra kapanır. Desteklenmeyen medya için önizleme boş kalabilir. Sunum kilidinde geçici gösterim kapalıdır.

**Gizlilik → Geçici gösterim, otomatik kilit ve PIN** bölümünden üzerine gelince gösterim isteğe bağlı açılabilir. Bu önizleme en fazla 3 saniye sürer. Aynı bölümde 1, 5 veya 15 dakikalık hareketsizlik kilidi seçilebilir. Chrome bunun için isteğe bağlı `idle` izni ister. Bilgisayar etkinleştiğinde WhatsApp kilidi kendiliğinden açılmaz.

**PIN ile perdeyi aç** seçeneği varsayılan olarak kapalıdır. Açmak için 6–12 rakamlı bir PIN belirleyip kurtarma kodunu kaydedin. Bundan sonra manuel, toplantı veya hareketsizlik kilidini açarken PIN istenir. Hatalı denemelerde bekleme süresi artar. PIN’i mevcut PIN ile kaldırabilir veya **PIN’imi unuttum** bölümünden kurtarma koduyla sıfırlayabilirsiniz. Her iki işlem de yalnızca yerel PIN ayarını kaldırır. Perdeyi açmak için ayrıca onay vermeniz gerekir.

## Teslim ZIP’i

Windows’ta PowerShell 7 ile depo kökünden çalıştırın:

```powershell
pwsh -File scripts/package-release.ps1 v0.15.1
```

Komut etiketteki kaynağı geçici bir klasörde açar, kilit dosyasındaki bağımlılıklarla derler ve `releases/perde-0.15.1.zip` dosyasını üretir. ZIP’in kökünde `manifest.json` bulunur. Chrome’da denemek için ZIP’i boş bir klasöre çıkarın ve **Paketlenmemiş öğe yükle** ile bu klasörü seçin.

**0.15.0 paket doğrulaması.** `054bf45` kaynağından iki derleme aynı ZIP dosyasını üretti (SHA-256 `cd79367704a4bb9e045c708c3da79e82ba9bd4730b99ec5e5d5004d648eb1320`). Arşivden çıkarılan uzantı temiz Chrome 159.0.8154.113 profilinde ilk kurulum ekranını açtı. Yerel sentetik WhatsApp Web sayfasında menünün kilit düğmesi yeşil perdeyi gösterdi, test sohbetini gizledi ve sayfa etkileşimini engelledi.

## Chrome Web Store belgeleri

- [Gizlilik politikası (Türkçe ve İngilizce)](docs/privacy-policy.md)
- [Mağaza paneli için izin gerekçeleri](docs/store-permissions.md)
- [Türkçe ve İngilizce mağaza başlığı ve açıklamaları](docs/store-listing.md)
- [Bakım notu ve son paket kontrolü](docs/bakim-notu.md)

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

Tam sunum kilidi yalnızca WhatsApp Web sayfasını kapatır. Günlük profiller sohbet listesinin, konuşma başlığının ve seçildiğinde açık konuşmadaki mesaj metinlerini, medyayı, yazma ve arama alanlarını maskeler. Medya içeren mesajın açıklaması ve dosya adı da gizlenir. Kişi/grup bilgi panelleri ve tanınan ilgili pencereler ayrı bilgi paneli seçeneğiyle kapanır. Tanınmayan WhatsApp yüzeyleri için tam kapsam garantisi verilmez. İşletim sistemi bildirimlerini, sesi, başka Chrome profillerini, yerel WhatsApp uygulamasını veya Chrome araç çubuğunu gizlemez. Google Meet denemelerinde izleyici yeşil perdeyi gördü. Paylaşanın yerel önizlemesinde WhatsApp içeriğinin kısa süre göründüğü denemeler de oldu. Güvenli kullanım için paylaşım öncesinde manuel kilit uygulanıp WhatsApp sekmelerindeki perde doğrulanmalıdır.

`0.15.0` güncellemesinden sonra uzantıyı yeniden yükleyip WhatsApp, Meet, Zoom Web ve Teams Web sekmelerini yenileyin. Toplantı ölçümleri **Yardım ve tanı → Toplantı test ölçümleri** bölümündedir; platform başına son 30 olayı oturum belleğinde tutar. DOM yanıt süresini gösterir, izleyiciye giden kareyi ölçmez.

`0.15.0`, menüyü **Gizlilik / Sunum / Toplantılar** sekmelerine ayırır. Kilit ve önemli uyarılar üstte, yardım bağlantısı altta kalır; yalnızca içerik bölümü kayar. Hazır profiller kısa özetle gösterilir, maske ayrıntıları ve platform ayarları gerektiğinde açılır. Ayrıntılı raporlar Yardım ve tanıdadır. Taslak/önizleme sekme geçişlerinde korunur. 185 otomatik test ve 407 sentetik Chrome kontrolü geçti. Kullanım ve canlı kabul adımları [sekmeli menü](docs/popup-menu.md) belgesindedir.

`0.14.2`, sohbet açık değilken yeni Windows indirme ekranının tanınmaması nedeniyle kalan doğrulama perdesini düzeltir. Ortak karşılama kontrolü ayrı küçük bir modüldedir; başlık, mesaj, medya ve yazma alanları açık konuşma yok olarak raporlanırken liste maskeleri sürer. Sohbet açma/kapatma, kayıtlı profille yenileme, bilinmeyen ekranın kapalı kalması ve tam kilit önceliği sınandı. 185 otomatik test ve 367 sentetik Chrome kontrolü geçti. Görsellerdeki sabit uygulama yazıları temel alındı; kullanıcı sonraki gerçek WhatsApp denemesinde sorunun çözüldüğünü doğruladı.

`0.14.1`, günlük koruma sorunlarını ayırmak için tanı raporlaması ekler. Bağlantı, zaman aşımı, sürüm/revizyon farkı, tutarsız rapor ve denetimin kesildiği alan menüde ayrı gösterilir. Yalnızca sabit neden kodları ve sekme sayıları aktarılır; hata metni, yığın izi veya sohbet içeriği saklanmaz. 185 otomatik test ve 318 sentetik Chrome kontrolü geçti. Bu tanı sürümünde canlı hatanın tetikleyicisi henüz kesinleşmemişti; sonraki sohbet kapalı ekran bulgusu 0.14.2 bölümündedir.

`0.14.0`, **Yoğun gizlilik — tüm günlük maskeler** profilini etkinleştirir. On maske birlikte uygulanır; profil seçerek geçiş yapmak kaydedilmiş Özel tercihlerini korur. Yoğun profilde bir kutuyu değiştirmek ekrandaki seçimlerle Özel’e geçer. Mevcut maskeleme modülleri kullanılır; şema 7, izinler ve bağımlılıklar değişmez. 181 otomatik test ve 307 sentetik Chrome kontrolü geçti. Gerçek WhatsApp’ta birleşik profilin canlı denemesi gereklidir; günlük profil tam Sunum kilidinin yerini almaz.

`0.13.0`, bağımsız **Kişi/grup bilgileri ve ilgili pencereler** seçeneğini ekler. Panel içeriği kapalı kalır; güvenle tanınan kapat/geri düğmeleri çalışır. Bilgi paneli, arama ve medya maskelerinin aynı yüzeyde çakışması önlenir. Mevcut tercihler şema 7’ye taşınır; yeni seçenek varsayılan kapalıdır. 178 otomatik test ve 281 sentetik Chrome kontrolü geçti. Yeni izin veya bağımlılık yoktur; bilgi panelinin canlı kabulü bekliyor.

`0.12.0`, bağımsız **Arama metni ve sonuçları** seçeneğini ekler. Genel arama kutusu, arama sırasındaki sonuçlar ve konuşma içi arama paneli maskelenir. Ortak alan bu seçeneği açmaz; eski tercihler korunur. 175 otomatik test ve 244 sentetik Chrome kontrolü geçti. Yeni izin veya bağımlılık yoktur; kullanıcı sonraki canlı denemesinde sorun gözlemlemediğini bildirdi.

`0.11.0`, bağımsız **Yazma alanındaki taslak** seçeneğini ekler. Taslak ve bu alandaki alıntı/bağlantı önizlemesi gizlenir; gerçek düzenleyici ve gönderme işlevi korunur. Ortak alan yazma maskesini açmaz; eski özel tercihler korunur. 171 otomatik test ve 202 sentetik Chrome kontrolü geçti. Yeni izin veya bağımlılık eklenmedi; kullanıcı yazma alanı maskesinin sorunsuz çalıştığını bildirdi.

`0.9.0`, Özel profilde bağımsız mesaj metni maskesi ekler; Ortak alan mesajları açık bırakır. Eski tercihler şema 3'e taşınırken yeni maske kapalı başlar. Mesaj kodu ve stilleri ayrı küçük dosyalardadır; yeni mesajlar liste/başlığı yeniden taratmaz. 165 otomatik test ve 126 sentetik Chrome kontrolü geçti. Yeni izin eklenmedi; kullanıcı sonraki canlı denemesinde mesaj metinlerinin düzgün çalıştığını bildirdi.

`0.8.0`, konuşma başlığı için iki bağımsız maske ve liste/başlık doğrulama sayıları ekler. Eski özel tercihler korunur; Ortak alan beş maskeyi açar. Başlık tanınamazsa gizlenir. Yeni izin yoktur. 155 otomatik test ve 67 sentetik Chrome kontrolü geçti; başlığın canlı kabulü bekliyor. Testler: `node tests/header.browser.mjs`, `node tests/daily.browser.mjs` ve `node tests/p1.browser.mjs`.

`0.7.2`, bozuk kilit kaydını açık varsayıma dönmek yerine kilitli duruma onarır. Meet köprüsü güncel paylaşım gözlemcisinden yanıt alarak ve belge kimliği üzerinden denetlenir; eski sekme kaydı hazır sayılmaz. İlgisiz sekmelerin yenilenmesi/kapanması metin taslağını ve önizlemeyi korur; hedef veya etkin paylaşım kaynağı değişince gerekli temizleme devam eder. 21 yeni regresyon testiyle toplam 149 otomatik test ve mevcut 40 sentetik Chrome kontrolü geçti. Yeni izin eklenmedi; kullanıcı sonraki canlı kontrollerinde sorun bildirmedi.

`0.7.1`, yerel incelemede bulunan altı P1 sorununu giderir: tarayıcının üst katmanındaki içerikler tam perde sırasında gizlenir; geçmişten dönüşte yeniden doğrulama beklenir; tanımlayıcısını kaybeden veya tamamen yeni tanınmayan liste alanları kapalı kalır. Manuel/kısayol kilidi mesaj temizliği hatalarından, katılım kilidi yardımcı kayıt hatalarından ayrılmıştır. Hedef, durum ve seçim sorgularının sekme yanıtını bekleyen kısmı kilit kuyruğu dışındadır; eski yanıtlar yeni işlemi geçersiz kılamaz. 128 otomatik test ve toplam 40 sentetik Chrome kontrolü geçti. Gerçek WhatsApp üzerinde bu sürümün canlı kabulü bekliyor; ilk yayın karesi için ek garanti verilmez.

`0.7.0`, **Günlük gizlilik** panelini ekler. Varsayılan Kapalı'dır. Ortak alan üç sohbet listesi maskesini açar; Özel bunları ayrı ayrı yönetir. Yoğun gizlilik henüz pasiftir. Profil tercihleri sunum kilidinden bağımsız saklanır; kilit açılınca günlük profil devam eder. Yeni izin yoktur. 123 otomatik test ve 22 sentetik Chrome kontrolü geçti; kullanıcı sonraki canlı kontrollerinde sorun bildirmedi. Tarayıcı kontrolü için Node.js 22+ ile `node tests/daily.browser.mjs` çalıştırılabilir.

`0.6.0`, **Onaylı mesaj** panelini ekler. Toplantıya katıldıktan sonra, paylaşımı başlatmadan önce hedef WhatsApp sekmesini seçin; seçili metni alın veya elle yapıştırın, **Önizle → Onayla ve göster** adımlarını tamamlayın. Metin yalnızca hedef belgede görünür, en geç 5 dakikada temizlenir. İlk paylaşım girişimi metni korur; yeni girişim veya algılanmış bitiş boş perdeye döner. Metin kalıcı depolamaya ve loglara yazılmaz. Yeni `alarms` izni süre sonunda temizleme içindir. Toplantı ayarları ve ölçümleri açılabilir bölümde bulunur. 114 otomatik test ve sentetik Chrome arayüz denemesi geçti. Kullanıcı 4 Aralık'ta metnin paylaşımda görünmesini ve bitişte boş perdeye dönüşünü gözledi; diğer kabul maddeleri bekliyor.

`0.5.0`, Teams Web prototipini ve kullanıcının bildirdiği **Ayrıl** düğmesini ekler. Derleme ve 97 otomatik test geçmiştir. İlk canlı denemede katılım ve iki paylaşım döngüsü DOM onayıyla gözlenmiştir; izleyici görüntüsü ve ilk kare koruması henüz doğrulanmamıştır. Teams anahtarı açıldığında yalnızca `teams.microsoft.com`, `teams.live.com` ve `teams.cloud.microsoft` için izin istenir. İlk izin sonrasında Teams sekmesini yenileyin. Katılım alt seçeneği aynı görüşmede bir kez kilitler; paylaşım isteği yeniden kilitler, ayrılma ve bitiş perdeyi açmaz. Teams masaüstü uygulaması kapsam dışındadır.

`0.4.1`, Zoom'un Türkçe arayüzünde kullanıcı tarafından bildirilen **Bitiş** düğmesini katılım algılayıcısına ekler. Bu metnin düğme açıklaması veya görünür metin olarak kullanılması test edilmiştir. 73 otomatik test geçmiştir. Kullanıcı düzeltme sonrası toplantıya girişte kilitlenmeyi tekrarlı olarak gözlemlemiştir; başarılı ve onaysız denemeler fizibilite notlarında ayrı tutulur.

**Zoom Web** varsayılan kapalıdır. Açıldığında yalnızca `zoom.us` ve alt alanları için isteğe bağlı izin istenir; Meet izni ve ayarları değişmez. İlk izin verildikten sonra önceden açık Zoom Web sekmesini yenileyin. Katılım alt seçeneği tanınan görüşmede bir kez kilitler; manuel açmadan sonra aynı katılım yeniden kilitlemez. Paylaşım isteği tekrar kilitler; iptal ve bitiş perdeyi açmaz. Bu otomasyon Zoom masaüstü uygulamasını kapsamaz.

**Toplantıya katılırken de kilitle** yalnızca Google Meet otomatik koruması açıkken etkinleştirilebilir. Ana seçenek kapatılırsa alt tercih saklanır ve mevcut perde korunur. Katılım, TR/EN arayüzde görünür görüşmeden ayrılma ve görüşme araçları üzerinden algılanır; ana sayfa ve kamera hazırlığı katılım sayılmaz. Bilinmeyen arayüzlerde **Durumu denetle** katılımın doğrulanamadığını bildirir. Katılım kilidi her katılımda bir kez uygulanır; manuel açmadan sonra aynı katılımın arayüz değişiklikleri tekrar kilitlemez. Paylaşım isteği yine kilitler.

Katılım seçeneği görüşme sırasında açılırsa tanınan mevcut katılım için de bir kez kilit uygulanır. Sayfa yenileme veya toplantıdan çıkıp yeniden katılma yeni bir katılım sayılır. Kullanıcının paylaştığı beş canlı katılım kaydının tamamında 1/1 WhatsApp sekmesi DOM onayı vermiş, sinyalden son DOM uygulamasına kadar yaklaşık 3–4 ms ölçülmüştür. Ayrıntılı sonuçlar ve test kapsamı fizibilite yönergesindedir.

`0.3.1`, kullanıcının canlı arayüzde bildirdiği **Görüşmeden çık** metnini de tanır. **Durumu denetle** ilerlemeyi ve tamamlanma saatini gösterir; katılım gözlemcisinin yanıt vermemesi, kontrollerin tanınmaması, kilidin beklenmesi ve doğrulanamaması ayrı bildirilir. Denetim kilit yanıtını sınırlı süre bekler, ardından güncel koruma durumunu okur. Kullanıcı, katılım kilidini, manuel açmadan sonra tekrar kilitlenmemeyi, yeniden katılımda kilitlenmeyi, erken kilitli paylaşım önizlemesini ve denetleme düğmesini sorunsuz denediğini doğrulamıştır.


`0.8.1`, başlık tanımında eksik test işareti, iç içe yerleşim ve ismi saran kişi bilgisi düğmesi için uyumluluk ekler. Belirsiz başlık gizli kalır; menü artık hangi alanın tanınamadığını belirtir. Kullanıcının 9 Aralık bildirimi sonrası hazırlandı; gerçek arayüzde yeniden deneme gereklidir. 156 otomatik test ve 78 sentetik Chrome kontrolüyle doğrulandı.

`0.8.2`, başlıktaki ek bir öğenin tanınamaması nedeniyle tüm başlığın gizlenmesini düzeltir. Seçili isim/fotoğraf maskeleri ve tanınan düğmeler çalışır; yalnızca bilinmeyen ek öğeler gizli kalır. Menü bu sonucu tam doğrulamadan ayrı gösterir. 158 otomatik test ve 85 sentetik Chrome kontrolü geçti. Kullanıcı sonraki canlı denemesinde başlık maskelerinin çalıştığını bildirdi.

`0.8.3`, uzantı yeniden yüklendiğinde eski WhatsApp belgesinin kapanışında görülen `Extension context invalidated` hatasını ele alır. `sendMessage` çağrısı Promise döndürmeden hata fırlatabilir; WhatsApp içerik betiğinin kapanış bildirimi ve ilk yükleme/geçmişten dönüş sorgusu artık hem senkron hataları hem Promise reddini mevcut hata akışına taşır. Kapanışta onaylı metin yerel olarak temizlenir ve perde uygulanır; bildirim başarısız olsa da bu adımlar tamamlanır. 162 otomatik test ve 20 P1 Chrome kontrolü geçti. Chrome kontrolü geçersiz bağlantıyı taklit eder; gerçek uzantı yeniden yükleme denemesi ayrıca yapılmalıdır.

Uzantıyı güncelledikten sonra önce Chrome uzantılar sayfasından Perde'yi yeniden yükleyin, ardından tüm açık WhatsApp Web sekmelerini yenileyin. Sonra Perde'nin Hatalar ekranındaki eski kayıtları temizleyin. Önceden yüklenmiş betik yeni hata yakalama kodunu içermez; ilk yenilemede eski bir kayıt daha oluşabilir. Yeni sayfayla kapanış/yenileme denemesini tekrarlayın. Bu düzeltme eski belge bağlantısını yeniden kurmaz; sayfanın yenilenmesi hâlâ gereklidir.

Teknik başvuru: [Chrome mesajlaşma API'si](https://developer.chrome.com/docs/extensions/develop/concepts/messaging) ve [uzantı güncellemesi sonrası eski içerik betiği bağlantısı](https://stackoverflow.com/questions/53939205/how-to-avoid-extension-context-invalidated-errors-when-messaging-after-an-exte).
