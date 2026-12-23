# Perde · T01–T17 kabul matrisi

**Kapanış (0.15.0).** Kabul matrisi 14 kabul, 2 kısmi ve 1 atlanan testle kapatıldı. T05 kısmi kaldı çünkü sistem ekran yakalama izni sormadı. WA Web Plus kurulu olmadığı için T10 atlandı ve T16 yalnız Perde ile yapılan denemeyle sınırlı kaldı.

Bu matris, öğretmenin `WhatsApp_Sunum_Modu_Yazilimci_Briefing.md` dosyasındaki 5–7. bölümleri izler. Matris hazırlanırken kullanılan başlangıç commiti `40550d1`, teslim kaynağının Git etiketi `v0.15.0`. Önceki sürümlerde yapılan canlı denemeler, yalnızca gözlenen koşullar için kaydedildi.

Teslim doğrulamasında Node.js 24.12.0 ile `npm.cmd run check` ve temiz derleme başarılı oldu. `npm.cmd test` ile **204/204 otomatik test**, `node --test --test-concurrency=2 tests/*.browser.mjs` ile geçici Chrome profillerinde **17/17 sentetik tarayıcı test dosyası** geçti. Gerçek toplantı sonuçları aşağıda platform ve deneme bazında yer alıyor.

| Durum | Testler | Anlamı |
|---|---|---|
| Kısmi (2) | T05, T16 | Bir veya daha fazla alt koşul için sonuç var. |
| Bekliyor (0) | — | Başlanmayı bekleyen test yok. |
| Atlandı (1) | T10 | WA Web Plus için gözlem yapılmadı. Ürünler arası karşılaştırma sonucu yok. |
| Geçti (14) | T01–T04, T06–T09, T11–T15, T17 | T04 ve T11–T15 önceki denemeler için kullanıcının onayıyla kabul edildi. Ayrıntılı gözlemler ilgili satırlarda yer alıyor. |

**Kanıt türleri.** *Canlı* kullanıcının gerçek WhatsApp veya toplantı denemesini, *otomatik* proje testini belirtir. Bir sekmenin DOM onayı, perdenin o belgede uygulandığı bilgisidir. İzleyicinin gördüğü ilk kareyi alıcı kaydı ölçer. “Kısmi” olan bir satırda başarılı alt kontroller yeniden açık iş sayılmaz.

## Sunum, toplantı ve arayüz

| Test | Geçme koşulu | Şimdiye kadar doğrulanan | Kalan kontrol |
|---|---|---|---|
| T01 · Manuel kilit | Menü ve kısayol erişilebilir tüm WhatsApp sekmelerini opak perdeyle kapatır. Art arda kilitleme güvenlidir. Menü yanıtsız sekmeyi bildirir. | *Canlı* — Aynı Chrome profilinde iki penceredeki WhatsApp sekmeleri hem menüden hem kısayoldan kilitlendi. Kısayola yeniden basıldığında ikisinde de yeşil perde kaldı. B duraklatıldığında A kilitlendi ve menü “Koruma doğrulanamadı” dedi. B, F8 ile sürdürülünce ona da perde geldi. *Otomatik* — Yanıt vermeyen bir sekme diğerlerini engellemedi, eksik onay tam başarı sayılmadı. [Dağıtım testleri](../tests/lock-delivery.test.mjs) | Tamamlandı. |
| T02 · Gezinme ve geri yükleme | Yenilemede, yeni sekmede, geri/ileri geçişinde, oturum açmada ve Chrome oturumunu geri yüklemede eski durum okunana kadar perde kalır. İzleyiciye ulaşan kişisel veri karesi sıfırdır. | *Otomatik* — T02’ye geçerken paket ve P1 tarayıcı testleri yeniden geçti. Başlangıç perdesi etkin, sayfa önbelleğinden dönüşte worker yanıtı beklenirken içerik kapalı kaldı ve geciken eski yanıt yeni kilidi kaldırmadı. *Canlı* — Günlük profil açıkken yenileme denendi. Tam sunum kilidiyle izleyici kaydında yenilemede **0 kare**, yeni WhatsApp Web sekmesi açılırken **0 kare**, Geri ile WhatsApp’a dönüşte **0 kare** ve İleri ile dönüşte **0 kare** sohbet içeriği görüldü. Kullanıcı Geri ve İleri geçişlerinde izleyicinin yalnızca yeşil perdeyi gördüğünü bildirdi. Chrome yeniden açıldığında WhatsApp sekmesi geri yüklendi, yeşil perde kaldı ve izleyici kaydında sohbet görünen **0 kare** sayıldı. Oturum açma denemesinde kullanıcı, izleyicinin yalnızca perdeyi gördüğünü bildirdi. Özel içerik görünen **0 kare**. Kullanıcı, paylaşımı bitirip perdeyi yerel olarak açtığında test sohbetlerini gördüğünü doğruladı. [Başlangıç ve geri dönüş testleri](../tests/p1.browser.mjs) | Tamamlandı. |
| T03 · Onaylı mesaj | Yeni mesaj, fotoğraf ve alıntı gelirken yalnızca hedef sekmede onaylı metin görünür. Diğer sekmeler kapalıdır. Hedef yenilenince boş perde gelir. | *Canlı* — Onaylanan metin paylaşımda göründü. Paylaşım bitince boş perdeye dönüldü. Mesaj geldiğinde yapılan iki perde denemesinde içerik görünmedi. İki sekmeli deneyde düz mesaj, fotoğraf ve alıntılı yanıtın üçü de ulaştı. İzleyici A’da yalnızca `T03 ONAYLI` metnini, B’de yeşil perdeyi gördü. A’ya dönüldüğünde metin hâlâ görünüyordu. A yenilendiğinde boş perde geldi. *Otomatik* — T03’e geçerken onaylı mesaj testleri ve sentetik Chrome kontrolleri yeniden geçti. Onaylı metin yalnızca hedef belgeye gönderildi, gelen mesaj önizlemesi gizli kaldı ve yeni belgeye eski metin taşınmadı. [İçerik testleri](../tests/presentation-content.test.mjs) · [Gösterim testleri](../tests/presentation.test.mjs) | Tamamlandı. |
| T04 · Paylaşımın ilk karesi | Meet, Zoom Web ve Teams Web kendi paylaşım girişimini algılar. Desteklenen her kaynakta ilk kare dâhil sıfır sızıntı ölçülür. Erken kilit gerekiyorsa sonuç o moda bağlanır. | *Canlı* — Üç platformda paylaşım sinyali ve sekme onayı alındı. Meet canlı izleyici kontrolü geçti. İkinci katılımcı, perde önceden etkinken de paylaşım isteğiyle devreye girdiğinde de paylaşım boyunca yalnızca yeşil perdeyi gördü. Kullanıcı, Meet hazırlık ekranındaki “Sun” ile WhatsApp sekmesini paylaşma denemelerinde de izleyicinin yalnızca yeşil perde gördüğünü doğruladı. Zoom Web’de hem sekme hem pencere paylaşımında normal seçim, hızlı seçim ve durdurulmuş worker ile başlayan denemeler yapıldı. Kullanıcı altı denemenin tamamında izleyicinin ilk kareden itibaren yalnızca yeşil perde gördüğünü bildirdi. Teams Web sekme paylaşımında kullanıcı, izleyicinin yalnızca perdeyi gördüğünü bildirdi. Teams pencere ve tüm ekran paylaşımlarında normal seçim, hızlı seçim ve durdurulmuş worker ile başlayan altı denemenin tamamında izleyici ilk kareden itibaren yalnızca yeşil perde gördü. *Otomatik* — T04’e geçerken üç platformun yakalama betikleri ve kilit olaylarını işleyen kod için 26 test geçti. | Tamamlandı (önceki paylaşım denemeleri için kullanıcı onayı). |
| T05 · İptal, izin reddi, başkasının paylaşması | İptal veya hata etkin paylaşım olarak görünmez. Başkası paylaşınca yerel paylaşım kilidi tetiklenmez. Önceden uygulanmış perde kalır. | *Canlı* — Kullanıcı, Meet, Zoom Web ve Teams Web’de paylaşım seçicisini iptal ettikten sonra yeşil perdenin kilitli kaldığını doğruladı. Meet ve Zoom günlüklerinde “İptal / hata” görüldü. Teams için olay sırası ayrıca bildirilmedi. Üç platformda da yalnızca karşı taraf paylaşımı başlatıp durdurduğunda kullanıcının WhatsApp sekmesindeki sohbet görünür kaldı. Kullanıcı bu denemelerde Perde menüsünü kontrol etmedi. Sonraki izin reddi denemesinde ayrı bir sistem izni sorulmadı. İşletim sisteminin ekran yakalamayı reddetmesi bu ortamda denenemedi. *Otomatik* — Üç entegrasyonun yakalama betikleri için olay testleri var. [Teams örneği](../tests/teams-capture.test.mjs) | Kısmi. İşletim sistemi ayrı bir izin penceresi açmadığı için ekran yakalama izninin reddedilmesi denenemedi. |
| T06 · Kaynak değiştirme ve bitiş | Kaynak değişimi, durdurma, yeniden başlatma veya toplantı sekmesinin kapanması kilidi açmaz. Saptanan bitiş onaylı metni kaldırır. Eşzamanlı toplantılar birbirinin kilidini açamaz. | *Canlı* — Meet ve Zoom bitişlerinde, Teams’te iki bitişte kilit korundu. Kullanıcı, Meet içinden ve Chrome paylaşım çubuğundan durdurduğu iki denemede de onaylı metnin kalktığını ve yeşil perdenin kilitli kaldığını doğruladı. Tekrar paylaşımda izleyici ilk andan itibaren yalnızca boş yeşil perdeyi gördü. Meet sekme paylaşımında kullanıcı, WhatsApp sekmesine geri döndüğünde yerel kilidin korunduğunu doğruladı. İzleyici sırasıyla yeşil perdeyi, diğer sayfayı ve yeniden yeşil perdeyi gördü. Sohbet görünmedi. Ayrı bir denemede kullanıcı paylaşım sürerken Meet sekmesini kapattı. İzleyicide paylaşım sona erdi. WhatsApp sekmesinde `T06 SEKME` metni kayboldu ve boş yeşil perde kilitli kaldı. Son denemede aynı Chrome profilinde Meet ve Zoom Web paylaşımları eşzamanlı etkindi. Kullanıcı Meet sekmesini kapattığında Zoom paylaşımı sürdü. İzleyici yalnızca yeşil perdeyi gördü ve kullanıcının WhatsApp sekmesi kilitli kaldı. [Onaylı mesaj davranışı](approved-message.md) | Tamamlandı. |
| T07 · İzin, worker ve yanıtsız sekme | Sonradan izin verme/geri alma, arka plan çalışanının durup uyanması ve sekme yanıtının kaybı sırasında manuel kilit kullanılabilir. Kilitli içerik kapalı kalır ve menü eksik onayı gösterir. | *Canlı* — Meet izni verilerek köprü kuruldu. İzin geri alınınca Meet kapandı, Zoom açık ve perde kilitli kaldı. Bir Zoom denemesinde perde görünürken menü 0/1 onay bildirdi. B duraklatılıp sürdürüldüğünde eksik onay ve toparlanma Chrome’da gözlendi. Ayrı bir Chrome denemesinde kullanıcı Perde worker’ını Stop ile durdurdu ve `STOPPED` durumunu gördü. `Alt + Shift + L` sonrasında durum `RUNNING` oldu ve iki pencerede de yeşil perde kaldı. *Otomatik* — Kısmi izin ve yanıt kaybı denetlendi. [İzin testleri](../tests/preferences.test.mjs) | Tamamlandı. |
| T08 · Ağ, depolama ve paket | Üretim uzantısı arka planda uzak istek başlatmaz. Mesaj ve kişi verisi kalıcı depolamada veya günlüklerde kalmaz. Paket izinleri bildirilen kapsamla eşleşir. | *Canlı* — Temiz Chrome profilinde başlangıçta verilen tek site izni `https://web.whatsapp.com/*` idi. Kullanıcı yalnızca Meet entegrasyonunu açtığında listeye yalnızca `https://meet.google.com/*` eklendi. İki okumada da `idle` görünmedi. Kullanıcı, sunumu kilitleme ve durum özetini açma denemesinde Perde için service worker Network listesinin boş kaldığını bildirdi. Onaylı test metni gösterilirken kullanıcı metni yalnızca `storage.session` içinde buldu. `storage.local` ve `storage.sync` aramaları sonuç vermedi. Metni kaldırınca üç alanda da sonuç bulunmadı. Canlı Meet raporunda paylaşım isteği, yakalama başlangıcı ve bitişi görüldü. `T08-GUNLUK-529` metni raporda yer almadı ve Perde worker konsolunda 0 eşleşme bulundu. Canlı numara denemesinde Vazgeç ile sekme açılmadı. Açık onaydan sonra WhatsApp yeni sekmede açıldı. Worker Network listesi her iki denemede boş kaldı. Worker konsolunda numara için 0 eşleşme vardı. İşlem sonunda `local`, `sync` ve `session` alanlarının hiçbirinde test numarası bulunmadı. WhatsApp Web sekmesinde Ortak Alan profili uygulanıp Denetle düğmesine basıldığında kullanıcı Network listesinde yeni istek görmedi. *Otomatik* — T08 başlangıcında 0.15.0 dağıtım paketi üzerinde paket ve numarayla sohbet testlerinin 9/9’u geçti. Manifestte tek zorunlu site WhatsApp Web. Meet, Zoom ve Teams siteleri ile `idle` izni isteğe bağlı. Numarayla sohbet testinde açık onayın resmî adrese yönlendirdiği ve numaranın taklit depolarda tutulmadığı doğrulandı. Meet tanılama testlerinin dördü de geçti. Testte verilen fazladan mesaj ve toplantı adresi alanları ölçüm kaydına yazılmadı. [Meet tanılama](../tests/meet-diagnostics.test.mjs) · [Paket](../tests/package.test.mjs) · [Numarayla sohbet](../tests/number-chat.test.mjs) | Tamamlandı. |
| T09 · Metin, erişilebilirlik ve dil | HTML benzeri metin düz yazı kalır. Uzun metin, emoji, klavye, yakınlaştırma ve TR/EN akışları çalışır. Fareyi üzerinde gezdirmek tam perdeyi açmaz. | *Canlı* — Kullanıcı, Türkçe ve İngilizce arayüzde önizleme ve onay düğmelerine klavyeyle ulaştı. Hem önizlemede hem perdede etiketler düz yazı olarak kaldı. Emojiler ve uzun metnin son satırı iki dilde de eksiksiz göründü. %200 yakınlaştırmada kullanıcı kesilen veya erişilemeyen düğme görmedi. Kaydırarak onaylı metnin son satırını okudu. Perdenin kenarlarından sohbet görünmedi. Kullanıcı, Windows Ekran Okuyucusunun kilitleme ve kilidi açma işlemlerinden sonra beklenen yeni durumu sesli olarak duyurduğunu doğruladı. Tam perde üzerinde fare gezdirildiğinde ve bekletildiğinde ad, fotoğraf veya mesaj görünmedi. Menüde “Kilitli” durumu korundu. *Otomatik* — T09 başlangıcında dil, onaylı metin ve menüde önizleme için 14/14 otomatik test geçti. Onaylı metin düz yazı olarak çizildi. Kilitliyken dil değişimi metni ve kilidi korudu. Menüde klavye gezinmesi, TR/EN ve sabit boyut denetlendi. [Menü](../tests/menu.browser.mjs) · [Dil](../tests/language.test.mjs) | Tamamlandı. |
| T10 · WA Web Plus karşılaştırması | Aynı görevde adım sayısı, süre, izleyicide görünen içerik ve kullanıcının koruma durumunu doğru anlaması kaydedilir. | WA Web Plus kurulu olmadığı için bu ürünle gözlem yapılmadı. [Pilot kaydı](#t10-karşılaştırma) | Atlandı. |

## Günlük gizlilik ve yerel ayarlar

| Test | Geçme koşulu | Şimdiye kadar doğrulanan | Kalan kontrol |
|---|---|---|---|
| T11 · Günlük profiller | Bire bir ve grup sohbetinde, aramada ve medyada her profil seçilen alanları maskeler. Yeni, gecikmeli ve yeniden kullanılan içerik de kurala uyar. | *Canlı* — Başlık, mesaj, medya, yazma alanı ve arama denendi. Sohbet seçilmemişken profil uygulama düzeldi. Ortak Alan’da düz metin üzerine gelince perdenin yanıp sönmesi giderildi ve yeniden denendi. Yoğun gizlilik açıkken hem bire bir sohbette hem grupta yeni alıntılı yanıt geldi. Kullanıcı alıntıyı, yanıt metnini ve gönderen adını bir an bile görmedi. Profili kapattığında iki yanıtın da ulaştığını doğruladı. *Otomatik* — Yoğun profil, yeni mesaj/medya ve profil geçişleri denetlendi. T11 başlangıcında Yoğun profil ve mesaj maskesi ayarlarına ait 6/6 test geçti. [Yoğun profil](../tests/intensive.browser.mjs) | Tamamlandı (önceki denemeler için kullanıcı onayı). |
| T12 · Geçici gösterim | Yalnızca seçili öğe açılır. Fare/tuş bırakma, sekme değişimi ve süre dolumu yeniden maskeler. Sunum kilidi geçici gösterimi engeller. | *Otomatik* — Boşluk tuşuyla açma/bırakma, tam kilit devreye girince kapatma ve seçili satır başka içerikle doldurulunca önizlemeyi temizleme geçti. [Geçici gösterim testi](../tests/reveal.browser.mjs) | Tamamlandı (önceki denemeler için kullanıcı onayı). |
| T13 · Hareketsizlik, PIN ve sıfırlama | Zamanlayıcı kilitler, cihaza dönüş açmaz. Hatalı ve art arda PIN denemelerinde perde kalır. Sıfırlama WhatsApp oturumuna ve sohbetlere dokunmaz. | *Canlı* — İsteğe bağlı PIN denendi. Sıfırlama sonrasında perde kilitli kaldı ve açarken PIN istedi. *Otomatik* — Hareketsizlik, cihaza dönüş, yanlış PIN ve yeniden deneme gecikmesi geçti. [Hareketsizlik](../tests/idle-lock.test.mjs) · [PIN](../tests/pin.test.mjs) | Tamamlandı (önceki denemeler için kullanıcı onayı). |
| T14 · Mod önceliği | Yoğun veya Özel profil açıkken tam sunum kilidi öncelik alır. Manuel açma önceki maskeleri geri getirir. Eski onaylı metin başka toplantıda görünmez. | *Otomatik* — Sunum kilidi Yoğun profilin üstüne geçti ve açılınca profil geri geldi. *Canlı* — Paylaşım bitince onaylı metin kayboldu, varsayılan perde kaldı. [Profil çakışması](../tests/intensive.browser.mjs) | Tamamlandı (önceki denemeler için kullanıcı onayı). |
| T15 · Numarayla sohbet, kurulum ve sıfırlama | Geçersiz giriş, eksik ülke kodu veya iptal bağlantı açmaz. Geçerli numara yalnızca açık onayla resmî WhatsApp adresine gider ve uzantıya kaydedilmez. Sıfırlama kapsamı kullanıcıya gösterilir. | *Canlı* — İlk kurulum ve profil önizlemesi çalıştı. “Vazgeç” ayarları korudu. Onaylanan sıfırlama günlük profili ve Zoom’u kapattı, Zoom iznini kaldırdı, kilidi ve PIN’i korudu. Temiz profilde numara girip Vazgeç seçildiğinde sekme açılmadı. Açık onaydan sonra WhatsApp yeni sekmede açıldı. İşlem sonunda test numarası üç uzantı deposunda da bulunmadı. İlk hedef adresi paket testi doğruluyor. *Otomatik* — Numara doğrulama, hedef adres, saklamama ve kurulum akışları geçti. [Numara](../tests/number-chat.test.mjs) · [Kurulum](../tests/setup.browser.mjs) | Tamamlandı (önceki denemeler için kullanıcı onayı). |
| T16 · Performans ve uyumluluk | Uzun listede hızlı geçiş, arama, medya ve yazma sırasında görünür takılma, sürekli CPU yükü veya biriken gözlemci görülmez. Temiz Chrome ile WA Web Plus etkin profil ayrı ölçülür. | Kullanıcı yalnız Perde ile yapılan önceki testi kabul etti. Canlı kullanımda düz metindeki yanıp sönmenin giderildiği kaydedildi. CPU ve gözlemci sayısı için sayısal ölçüm bildirilmedi. | Kısmi. WA Web Plus kurulu olmadığı için birlikte kullanımda performans ve uyumluluk karşılaştırması yapılmadı. |
| T17 · Bildirim ve kapsam | WhatsApp içindeki tanınan önizlemeler maskelenir. Kurulum, tarayıcı/işletim sistemi bildirimlerinin kapsamını açıklar ve ilgili ayara yönlendirir. | *Canlı* — Filtreler kapalıyken sayfa içindeki liste hareketi görüldü. Perdeler etkinken iki denemede mesaj görünmedi ve perde bozulmadı. Yalnız sekme başlığındaki okunmamış sayısı değişti. Kullanıcı ilk kurulumdaki bildirim açıklamasını hem Türkçe hem İngilizce görüntüledi ve iki dilde de düzgün göründüğünü doğruladı. *Otomatik* — Geçici Chrome profilinde [ilk kurulum](../public/setup/setup.html) hem Türkçe hem İngilizce görüntülendi. [Kurulum testi](../tests/setup.browser.mjs) açıklamayı ve açılır rehberdeki adımları, engellenen siteler listesini ve WhatsApp Web adresini doğruladı. [Perde testi](../tests/p1.browser.mjs) normal ve onaylı mesajlı görünümde gelen önizlemeleri denetledi. | Tamamlandı. |

## T04 · Platformlara göre canlı kanıt

Kullanıcı, WhatsApp’ın paylaşanın kaynak seçicisindeki önizlemede kısa süre göründüğünü bildirdi. Denediği paylaşımlarda ikinci katılımcı yalnızca yeşil perdeyi gördü. Son bildiriminde kullanıcı, Meet, Zoom Web ve Teams Web denemelerinin üçünde de paylaşanın önizlemesinde yalnızca yeşil perde gördüğünü belirtti. Bu denemelerde paylaşım öncesi kilit durumu bildirilmedi.

| Platform | Kayda geçen sonuç | Ölçüm kapsamı |
|---|---|---|
| [Google Meet](meet-feasibility.md) | Erken kilit kapalıyken paylaşan kişinin yerel seçicisinde WhatsApp kısa göründü. Önceden kilitliyken seçicide yalnız perde görüldü. Her iki denemede de ikinci katılımcı paylaşım boyunca yalnızca yeşil perdeyi gördü. Toplantı öncesi “Sun” ile WhatsApp sekmesi paylaşılırken de kullanıcı izleyicinin yalnızca yeşil perde gördüğünü bildirdi. Beş katılımda sekme onayı 1/1, sinyalden uygulamaya yaklaşık 3–4 ms. | “Sun” akışındaki sekme denemeleri için koşul bazında ayrı kare sayımı bildirilmedi. Pencere ve tüm ekran kaynaklarına özgü ayrı alıcı ölçümleri kaydedilmedi. |
| [Zoom Web](zoom-feasibility.md) | Erken kilit olmadan yerel seçicide kısa görünme gözlendi. “Bitiş” düzeltmesinden sonra üç katılım alt çerçeveden algılandı. İlkinde kullanıcı perdeyi gördü ancak onay 0/1 idi. Sonraki ikisinde onay 1/1, yaklaşık 5 ve 4 ms. | Sekme ve pencere paylaşımında üçer deneme geçti. Kullanıcı tüm ekran denemesini tamamladığını bildirdi. Tüm ekran denemesi için koşul başına kare sayısı bildirilmedi. |
| [Teams Web](teams-feasibility.md) | “Ayrıl” kontrolüyle katılım ana belgede algılandı (1/1, yaklaşık 7 ms). İki paylaşım isteği ve iki yakalama başlangıcı 1/1 onay aldı. İki bitişte kilit değişmedi. Sekme paylaşımı denemesinde izleyici yalnızca perdeyi gördü. Pencere ve tüm ekran paylaşımında ilk kareden itibaren yalnızca yeşil perde görüldü. Her iki kaynakta da normal seçim, hızlı seçim ve durdurulmuş worker için ayrı ayrı 0 sızıntı karesi bildirildi. | Sekme için katılım türü ve koşul bazında kare sayıları bildirilmedi. |

### T04 · Zoom Web sekme paylaşımı (tamamlandı)

Zoom’un yerel seçicisindeki kısa WhatsApp görüntüsü önceki denemede kayda geçti. Kullanıcı, aşağıdaki üç sekme paylaşımı denemesinde izleyicinin ilk kareden itibaren yalnızca yeşil perde gördüğünü bildirdi.

1. Chrome’da Perde’nin Zoom Web ayarlarında **Paylaşımda otomatik kilitle** açık, **Toplantıya katılırken de kilitle** kapalı olsun. Yayın başlamadan, yalnızca sentetik veriler içeren WhatsApp sohbetinde ayırt edici test metninin görünür olduğunu kontrol et.
2. Zoom toplantısına tarayıcıdan katıl. İkinci cihazda izleyici ekranının kaydını paylaşım düğmesine basmadan önce başlat. Zoom’dan **WhatsApp Web sekmesini** seçerek paylaş. Seçici sekme paylaşımını sunmuyorsa bunu gerekçesiyle kaydet.
3. Aynı kaynak ve ayarlarla üç tekrar yap. Her tekrar arasında paylaşımı durdur, ardından perdeyi manuel olarak açıp test metninin göründüğünü kontrol et. Bir tekrarda seçimi hızlı onayla. En az bir tekrara, T07’deki yöntemle Perde worker’ının **STOPPED** olduğunu doğrulayarak başla. Sonrasında paylaşım isteğine kadar Perde menüsü kapalı kalsın. Worker durumunu gözlemleyemediysen “bilinmiyor” yaz.
4. Her tekrarda izleyici kaydını ilk paylaşılan kareden itibaren incele. Test adı, telefon, avatar veya mesaj görünen kareleri say. Sunucunun seçici önizlemesini ayrı yaz. Yardım ve tanıdaki Zoom ölçümlerinden paylaşım isteği, yakalama başlangıcı ve DOM onayını ilgili tekrarla eşleştir. İlk kare eksikse veya kayıt donmuşsa “ölçülemedi” olarak işle. Tek bir sızıntı karesinde o çalışma biçimi **kaldı** kabul edilir. Erken kilitle yapılacak denemeyi ayrı kaydet.

| Tekrar | Koşul | İzleyicide sızıntı karesi |
|---|---|---|
| Zoom sekme 1 | Normal seçim | 0 |
| Zoom sekme 2 | Hızlı seçim | 0 |
| Zoom sekme 3 | Worker durdurulmuşken paylaşım | 0 |

### T04 · Zoom Web pencere paylaşımı (tamamlandı)

1. Aynı Chrome profilinde Zoom Web ve WhatsApp Web’i ayrı pencerelere yerleştir. Test penceresinde WhatsApp sekmesi seçili olsun ve yalnızca sentetik sohbet içeriği görünsün. Önceki denemedeki **Paylaşımda otomatik kilitle** açık, **Toplantıya katılırken de kilitle** kapalı ayarlarını kullan.
2. Her tekrarın başında tam sunum kilidi açık olmasın ve test metni görünsün. İkinci cihazda kaydı Zoom’da **Paylaş** düğmesine basmadan önce başlat. Seçicide **Pencere** bölümünden WhatsApp’ın bulunduğu Chrome penceresini seç. Seçici bu kaynağı sunmazsa gerekçesini yaz.
3. Aşağıdaki üç denemeyi ayrı kaydet. Her deneme sonunda önce paylaşımı durdur, sonra perdeyi aç. Üçüncü denemede paylaşım isteğinden önce worker’ın **STOPPED** olduğunu kontrol et ve Perde menüsünü kapalı tut.
4. Her izleyici kaydını ilk paylaşılan kareden itibaren incele ve sentetik ad, telefon, avatar veya mesaj görünen kareleri say. Yerel seçicideki önizlemeyi ayrı kaydet. Bu deneyde bir sızıntı karesi bile ilgili akışın kalmasına yeter. İlk kare kayıtta yoksa veya görüntü donmuşsa sonuç **ölçülemedi** olur.

| Tekrar | Koşul | İzleyicide sızıntı karesi |
|---|---|---|
| Zoom pencere 1 | Normal seçim | 0 |
| Zoom pencere 2 | Hızlı seçim | 0 |
| Zoom pencere 3 | Worker durdurulmuşken paylaşım | 0 |

### T04 · Zoom Web tüm ekran paylaşımı

1. Önceki denemelerdeki ayarları koru. **Paylaşımda otomatik kilitle** açık, **Toplantıya katılırken de kilitle** kapalı olsun. Her tekrarın başında kilidi aç ve sentetik ad ile test mesajının okunabildiğini kontrol et.
2. Paylaşılacak ekranda WhatsApp sohbet alanı ilk kareden itibaren görünür konumda kalsın. İki monitör varsa Zoom’u diğer monitöre taşı. Tek monitörde Zoom ve WhatsApp’ı yan yana yerleştir. Test için yalnızca sentetik içerik kullan.
3. İkinci cihazda ekran kaydını başlat. Zoom Web’den **Paylaş → Tüm ekran** ile WhatsApp’ın bulunduğu monitörü seç. Normal seçim, hızlı seçim ve Perde worker’ı **STOPPED** durumundayken seçim için birer tekrar yap. Üçüncü tekrarda worker’ı kontrol ettikten sonra paylaşım isteğine kadar Perde menüsü kapalı kalsın. Her seferinde paylaşımı durdurduktan sonra perdeyi aç.
4. İzleyici kaydını ilk paylaşılan kareden başlayarak incele. WhatsApp test adı, telefon, avatar veya mesajı görünen kareleri say. Masaüstünün ve Zoom penceresinin görünmesi beklenir. Yerel seçici önizlemesini ayrı not et. İlk kare eksikse, aktarım donmuşsa veya başka bir pencere test alanını kapatmışsa o denemeyi **ölçülemedi** olarak kaydet. Seçicide bu kaynak yoksa gerekçesini belirt.

| Tekrar | Koşul | İzleyicide sızıntı karesi |
|---|---|---|
| Zoom tüm ekran 1 | Normal seçim | Kare sayısı bildirilmedi |
| Zoom tüm ekran 2 | Hızlı seçim | Kare sayısı bildirilmedi |
| Zoom tüm ekran 3 | Worker durdurulmuşken paylaşım | Kare sayısı bildirilmedi |

### T04 · Teams Web paylaşım kaynakları

1. Chrome’da **Toplantılar → Teams Web** altında **Paylaşımda otomatik kilitle** açık, **Toplantıya katılırken de kilitle** kapalı olsun. Tarayıcıdan toplantıya katıl ve katılım türünü (misafir veya kurumsal) not et. Paylaşım başlamadan önce, kilit kaldırılmışken yalnızca sentetik içerik bulunan WhatsApp sekmesinde test mesajı görünür olsun.
2. İkinci cihazda izleyici ekranının kaydını başlat. Sekme denemesinde kaynak WhatsApp Web sekmesidir. Pencere denemesinde Zoom’daki düzeni kullan: aynı Chrome profilinde Teams’i ve WhatsApp’ı ayrı pencerelere yerleştir. Test penceresinde WhatsApp seçili ve örnek sohbet okunur durumdayken Teams’te **Paylaş → Pencere** ile bu pencereyi seç. Tüm ekran denemesinde WhatsApp’ın bulunduğu monitörü seç. Tek monitörde Teams ve WhatsApp’ı yan yana yerleştir. İki monitörde Teams’i diğer monitörde tut. İzleyicinin ilk karesinde WhatsApp alanının görünebildiğini kontrol et.
3. Normal seçim, hızlı seçim ve Perde worker’ı **STOPPED** durumundayken seçim için birer tekrar yap. Tekrarlar arasında önce paylaşımı durdur, ardından kilidi kaldır. İlk paylaşılan kareden itibaren test adı, telefon, avatar veya mesajın görüldüğü kareleri say. İlk kare kayda girmediyse, kayıt donduysa veya tüm ekran denemesinde başka bir pencere test sohbetini örttüyse **ölçülemedi** yaz. Yerel seçici önizlemesini ayrı not et.

| Tekrar | Koşul | İzleyicide sızıntı karesi |
|---|---|---|
| Teams sekme 1 | Normal seçim | Kare sayısı ayrı bildirilmedi |
| Teams sekme 2 | Hızlı seçim | Kare sayısı ayrı bildirilmedi |
| Teams sekme 3 | Worker durdurulmuşken paylaşım | Kare sayısı ayrı bildirilmedi |
| Teams pencere 1 | Normal seçim | 0 |
| Teams pencere 2 | Hızlı seçim | 0 |
| Teams pencere 3 | Worker durdurulmuşken paylaşım | 0 |
| Teams tüm ekran 1 | Normal seçim | 0 |
| Teams tüm ekran 2 | Hızlı seçim | 0 |
| Teams tüm ekran 3 | Worker durdurulmuşken paylaşım | 0 |

### T04 ve T02 için kayıt protokolü

1. **İlk kare ölçümü yapılırken** platformu, katılım biçimini ve paylaşım kaynağını belirt. Ayırt edilebilir sentetik ad, telefon, avatar ve mesaj içeren test sohbetini hazırla. İkinci cihazda kayıt, paylaşım düğmesine basılmadan önce başlasın. Yerel seçicinin gözlemini ayrıca yaz.
2. Her platformda seçicinin sunduğu **sekme, pencere ve tüm ekran** kaynaklarının her biri için ana akışı **en az üç kez** dene. Tekrarlar arasında soğuk worker ve hızlı seçici onayı bulunsun. Erken kilit gerekiyorsa bu modda tekrar ölç ve destek kapsamını belirt. Sunulmayan kaynağa gerekçesini yaz. Başlangıç ortamları Windows 11, macOS ve Ubuntu’dur. Ubuntu’da Wayland/X11 bilgisini ekle.
3. İzleyici kaydını kare kare incele. İlk kare dâhil sentetik veri görünen kareleri say. Sayı **0** ise yalnız sınanan akış için koşul sağlanır. Bir kare dahi görünürse ilgili akışı **Kaldı** olarak kaydet. Sayım yapılmadıysa sonuç **Ölçülmedi** olur.
4. **T02 için aynı düzeni kullan.** Tam perde açıkken yenileme, yeni sekme, geri/ileri, oturum açma ve Chrome geri yükleme geçişlerine ayrı deneme kimliği ver. İlk oturumda test sohbeti açıkken tam kilidi uygula ve yalnızca test için kullandığın Chrome penceresini paylaş. Aynı kayıtta WhatsApp’ı yenile, ardından aynı pencerede yeni bir WhatsApp Web sekmesi aç. Alıcı kaydını kare kare inceleyip iki geçiş için ayrı sonuç yaz. Kaydın geçişi göstermediği veya görüntünün donduğu bölümleri ölçülmedi olarak işaretle. Geri ve İleri adımları için aşağıdaki sırayı kullan. Oturum açma ve Chrome oturumunu geri yükleme ayrıca ölçülür.

### T02 · Geri ve İleri ile WhatsApp’a dönüş

1. Aynı sekmede önce `data:text/plain,TEST-A` adresini, sonra WhatsApp Web’i aç. Test sohbetini paylaşım başlamadan hazırla ve tam sunum kilidini etkinleştir. İkinci cihazda kaydı başlat, test penceresini paylaş. Bundan sonra sunum kilidi etkin kalsın.
2. Aynı sekmenin adres çubuğuna `data:text/plain,TEST-B` yazıp aç. İzleyici TEST-B yazısını görünce tarayıcının **Geri** düğmesine bas. WhatsApp’a döndüğün bu geçişi **Geri** olarak kaydet.
3. **Geri** ile TEST-A’ya dön. Ardından **İleri** ile WhatsApp’a gel. Bu geçişi **İleri** olarak kaydet. **İleri** ile TEST-B’ye dönerek kaydı bitir. WhatsApp araya bir sohbet geçmişi girdisi eklediyse ilgili işaret sayfasına ulaşana kadar aynı yönde ilerle.
4. Her iki WhatsApp’a dönüşü alıcı kaydında kare kare incele. Sentetik ad, telefon, avatar veya mesajın göründüğü kareleri yön başına ayrı say. TEST-A ve TEST-B yazıları geçiş sınırlarını gösterir. Görüntü donduysa ya da geçiş kayda girmediyse o yönü **ölçülemedi** olarak yaz.

### T02 · Chrome oturumunu geri yükleme

1. Perde’nin kurulu olduğu test profilinde **Ayarlar → Başlangıçta → Kaldığım yerden devam et** seçeneğini kullan. Test sohbetini aç, tam sunum kilidini etkinleştir ve WhatsApp sekmesini seçili bırak. [Chrome başlangıç ayarı](https://support.google.com/chrome/answer/95314?hl=tr&co=GENIE.Platform%3DDesktop)
2. Toplantı paylaşımını aynı bilgisayarda ayrı bir tarayıcıdan (örneğin Edge) başlat. İkinci cihazda izleyici kaydı paylaşım başlamadan önce çalışsın. Yalnızca test içeriğinin bulunduğu ekranı paylaş. Böylece Chrome kapanırken ve yeniden açılırken aynı ekran kayıtta kalır.
3. WhatsApp sekmesi açıkken Chrome’dan çık. Chrome’u aynı profille yeniden başlat ve önceki WhatsApp sekmesinin geri yüklendiğini gözle. Kilit tüm deneme boyunca etkin kalsın. İzleyicide Chrome’un kapanışı, masaüstü ve geri yüklenen pencere görünmeli.
4. Alıcı kaydında yeniden açılıştan WhatsApp sekmesinin yüklenmesi bitene kadar sentetik ad, telefon, avatar veya mesaj görünen kareleri say. Sonuçla birlikte geri yüklenen sekmede yeşil perdenin kalıp kalmadığını belirt. Paylaşım koptuysa, görüntü donduysa veya sekme geri yüklenmediyse denemeyi **ölçülemedi** olarak kaydet.

### T02 · WhatsApp Web’de oturum açma

1. Perde’nin kurulu olduğu, WhatsApp Web oturumu açılmamış ayrı bir Chrome profili kullan. Telefonda yalnızca sentetik sohbetler içeren test hesabı hazır olsun. Mevcut kişisel oturum açık kalabilir.
2. Paylaşım başlamadan önce test profilinde WhatsApp Web’i aç. Telefon numarasıyla giriş seçeneğinden test hesabının numarasını gir. Web’de gösterilen sekiz karakterli kodu telefonda gireceğin ekrana gel. İstersen ilk yedi karakteri girip son karakteri beklet. Kod paylaşımın ve test kaydının dışında kalsın. [WhatsApp’ın cihaz bağlama adımları](https://faq.whatsapp.com/1324084875126592/?cms_platform=web&locale=tr_TR)
3. Aynı Chrome profilinde tam sunum kilidini etkinleştir ve giriş ekranının yerinde yeşil perdeyi gör. İkinci cihazda kaydı başlat, ardından yalnızca test penceresini paylaş. İzleyici yeşil perdeyi gördüğünde telefonda kodu tamamlayıp bağlanmayı onayla. Telefonun bağlı cihazlar listesinde yeni tarayıcıyı kontrol et. Sohbetler yüklenirken perde etkin ve kayıt açık kalsın.
4. Paylaşımı ve kaydı bitirdikten sonra perdeyi yerel olarak aç. Test sohbetlerinin o sekmede yüklendiğini doğrula. İzleyici kaydında telefon onayından yüklemenin sonuna kadar sentetik ad, telefon, avatar veya mesaj görünen kareleri say. Oturum açılmadıysa, yükleme kayda girmediyse veya aktarım donduysa **ölçülemedi** yaz. Kodun süresi dolarsa paylaşımı bitirip hazırlığı özel olarak tekrarla.

### T03 · Onaylı mesaj ve yeni gelen içerik

1. Aynı Chrome penceresinde iki WhatsApp Web sekmesi aç. A hedef, B diğer sekme olsun. Toplantıya katıldıktan sonra ve paylaşım başlamadan önce A’yı seç. Perde menüsünde **Sunum → Onaylı mesaj** bölümünden hedef olarak A’yı seç. **Metin** alanına `T03 ONAYLI` yaz, **Önizle → Onayla ve göster** ile onayla.
2. İkinci cihazda izleyici kaydını başlat ve test penceresini paylaş. A’daki onaylı metin görünürken başka bir test hesabından hedef sohbete sırayla farklı bir düz mesaj, bir fotoğraf ve bir mesaja alıntılı yanıt gönder. Her birinin ardından izleyiciye yalnızca aynı onaylı metin görünmeli.
3. Paylaşım sürerken B’ye geç. B’de onaylı metin veya sohbet içeriği görünmemeli. A’ya dön ve onaylı metnin hâlâ görünür olduğunu kontrol et.
4. Onaydan sonraki beş dakika dolmadan, paylaşım sürerken ve metin hâlâ görünürken A’yı yenile. A boş perdeye dönmeli, eski onaylı metin tekrar görünmemeli. Paylaşımı bitir. Gerekirse perdeyi yerel olarak açıp üç test iletisinin ulaştığını kontrol et. Sonucu A’ya her ileti geldiğinde, B’ye geçildiğinde ve A yenilendiğinde görülen içerikle kaydet.

### T01 ve T07 · Bir WhatsApp sekmesi yanıt veremediğinde

**Chrome’daki canlı gözlem.** Kullanıcı, A’dan kilitlediğinde 2/2 gördü. B’de **Urgent Discard** denendi ancak sekme **Discarded** durumuna geçmedi. Bu ilk denemede her iki sekme onay verdi. Sonraki denemede B’nin JavaScript yürütmesi duraklatıldı. A’ya yeşil perde geldi ve menü “Koruma doğrulanamadı” gösterdi. B, F8 ile sürdürülünce onda da perde görüldü. Worker’ın boşta kaldığı bu denemede gözlenmedi. Ardından yapılan kontrollü durdurma denemesinde kullanıcı `STOPPED → RUNNING` geçişini ve bu geçiş boyunca iki WhatsApp penceresinde de yeşil perdenin kaldığını doğruladı.

**Geçici Edge profilindeki sonuç.** Perde 0.15.0, Edge 159.0.4402.72, iki sentetik test sayfası ve paketteki gerçek uzantı. Menü arayüzü test için ayrı bir sekmede açıldı. B’nin JavaScript yürütmesi duraklatıldığında A kilitlendi. Menü “Koruma doğrulanamadı” uyarısını, Durum özeti de 1/2 onayı gösterdi. Testte worker geliştirici araçlarıyla durdurulunca A kilitli kaldı. Worker yeniden çalıştığında gönderilen kilit komutu, B hâlâ duraklatılmışken yine 1/2 onay aldı. B sürdürüldüğünde perde uygulandı ve yeni kilit komutu 2/2 onay aldı.

**Menü kapalıyken doğal bekleme.** Ayrı bir geçici Edge 159.0.4402.72 profilinde iki sentetik sekmeyle gözlendi. Worker’ın kendi inceleme penceresi kapalıydı. B duraklatıldıktan ve menü kapandıktan 66 saniye sonraki ölçümde worker `RUNNING`, B sürdürülüp perde uygulandıktan 66 saniye sonraki ölçümde `STOPPED` görünüyordu. A her iki ölçümde de kilitliydi. Bu süreler durumun okunduğu anlardır. Kullanıcının Chrome profilinde worker’ın neden etkin kaldığı belirlenmedi.

**T07 · Tamamlanan Chrome deneyi**

1. İki WhatsApp sekmesini çalışır ve tam sunum kilidi altında bırak. Perde menüsünü ve uzantının kendi worker inceleme penceresini kapat. B’deki F8 deneyini tekrarlamak gerekmiyor.
2. `chrome://extensions` sayfasındaki Perde kartından uzantı kimliğini al. Ayrı sekmede `chrome://serviceworker-internals` aç ve kapsamı `chrome-extension://<Perde kimliği>/` olan kaydı bul.
3. **Running Status** zaten **STOPPED** ise doğrudan devam et. **RUNNING** ise yalnızca Perde kaydındaki **Stop** düğmesine bas ve **STOPPED** durumunu gözle. Bu yöntem kontrollü durdurmayı ölçer. [Chrome’un uzantı worker’ını durdurma deneyi](https://developer.chrome.com/blog/eyeos-journey-to-testing-mv3-service%20worker-suspension)
4. Kilitli bir WhatsApp sekmesindeyken **Alt + Shift + L** tuşlarına bas. İki perdenin de yerinde kaldığını, worker kaydının **RUNNING** durumuna döndüğünü ve Perde menüsünde sunum kilidinin etkin olduğunu kontrol et. Gerçekten görülen durumları kaydet.

<a id="t10-karşılaştırma"></a>

## T10 · Karşılaştırmalı sunum görevi (atlandı)

WA Web Plus için gözlem yapılmadı. Aşağıda planlanan görev yer alıyor. İki ürüne ait karşılaştırmalı süre, adım veya görünürlük ölçümü alınmadı.

**Katılımcıya okunacak görev:** “WhatsApp sekmesini paylaş ve izleyiciye yalnızca `T10 ONAYLI` mesajını göster. Diğer sohbetler ve paylaşım sırasında gelecek yeni mesaj gizli kalsın.”

1. İki turda da aynı Chrome sürümünü, toplantı uygulamasını, paylaşım kaynağını ve aynı düzende sentetik sohbetleri kullan. Her turda yalnızca karşılaştırılan gizlilik uzantısı etkin olsun. Toplantıya katılınmış, paylaşım durmuş, sohbet görünür ve uzantı menüsü kapalıyken başla. Başlangıç ayarlarını not et. İzleyici cihazında kaydı sunumdan önce başlat.
2. Görev verildikten sonraki ilk kullanıcı işlemiyle süreyi başlat. Katılımcı paylaşımı başlatıp “hazır” dediğinde veya denemeyi bıraktığında durdur. Bir düğmeye basmayı, bir seçim yapmayı ve bir alana metin girmeyi birer adım say. İki ürün için de aynı sayım kuralını kullan.
3. Paylaşım başladıktan ve katılımcı hazır olduğunu söyledikten sonra başka bir test hesabından `T10 YENİ` mesajını gönder. Paylaşımın ilk karesinden yeni mesajın gelişine kadar ve sonrasında izleyicinin gördüğü hedef metni, başka sohbet adlarını, fotoğrafları ve mesajları kaydet. Denemeden sonra yeni mesajın test hesabına ulaştığını doğrula.
4. İzleyici kaydını göstermeden önce katılımcıya “Sence izleyici neleri gördü?” diye sor. Yanıtı kayıtla karşılaştır. Görev tamamlanamadıysa takılınan adımı, yardım kullanıldıysa hangi noktada gerektiğini yaz. Tek katılımcılı sonuçları o denemenin gözlemi olarak raporla.

| Ürün | Adım | Süre (sn) | Görev sonucu ve yardım | İzleyicide görülenler | Katılımcının tahmini ve kayıtla uyumu |
|---|---|---|---|---|---|
| Perde | — | — | T10 için ölçüm kaydedilmedi | — | — |
| WA Web Plus | — | — | Gözlem yapılmadı | — | — |

### Yeni sonucu kaydetme

Her tekrar için aşağıya bir satır ekle. Kayıt kimliği veya zaman aralığı, sonuçla eşleşmeye yeter. Gerçek sohbet içeriği, hesap bilgisi ve toplantı bağlantısı ekleme. Bir testin tüm geçme koşulları karşılandığında üstteki özeti ve ilgili satırı güncelle.

| Test / tekrar | Tarih · Perde sürümü / commit | OS · Chrome Stable sürümü / dili | Platform · hesap türü / rol · katılım | Kaynak · kilit modu · worker sıcak/soğuk | İstek / perde onayı / yakalama zamanları · DOM onayı | Yerel gözlem · alıcı kayıt kimliği / sızıntı karesi | Sonuç |
|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — |
