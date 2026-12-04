# Onaylı mesaj gösterimi — 0.6.0

## Durum ve kapsam

`feat/approved-message` branch'i üzerinde F03, F04 ve F08 için ilk uygulama hazırdır. Derleme ve 114 otomatik test geçti. Son süre denetimi ve arayüz metni düzeltmesinden sonra ilgili 17 test yeniden geçti. Ayrı headless Chrome profilinde sentetik verilerle seçili metni alma, düz metin önizlemesi, hedef etiketi, düzenleme, onay, kaldırma, paylaşımda taslak temizliği ve 360 px düzen denetlendi. Gerçek tarayıcıda opak perde ve düz metin kartı da çizilerek incelendi.

Bu özellik henüz kullanıcının WhatsApp hesabında ve gerçek Meet/Zoom/Teams görüşmesinde kabul testinden geçmedi. Sentetik tarayıcı testi gerçek uzantı izinlerini veya izleyiciye ulaşan ilk kareyi doğrulamaz.

## Kullanım

1. Uzantıyı `chrome://extensions` üzerinden yeniden yükleyin; sürüm **0.6.0** olmalı. WhatsApp ve açık toplantı sekmelerini yenileyin.
2. Toplantıya katılımda kilitleme açıksa önce toplantıya katılın. **Ekran paylaşımını başlatmadan önce** metni hazırlayın.
3. Popup'taki **Onaylı mesaj** bölümünde hedef WhatsApp sekmesini seçin. Liste sohbet başlığı veya kişi adını okumaz; sekmeler sırayla ve etkinlik bilgisiyle gösterilir.
4. Kilitli olmayan hedef WhatsApp'ta metni açıkça seçip **WhatsApp'ta seçili metni al** düğmesine basın veya metni elle yapıştırın. Seçim yoksa, çok uzunsa veya WhatsApp kilitliyse elle yapıştırma kullanılabilir. Eklenti bu amaçla kilidi kendiliğinden açmaz.
5. **Önizle** ile metni ve hedefi kontrol edin. HTML gibi görünen içerik de düz yazıdır. En fazla 1000 karakter kabul edilir; uzun içerik sessizce kesilmez.
6. **Onayla ve göster**, önce tüm erişilebilir WhatsApp sekmelerinden boş perde onayı ister. Sonra yalnızca hedef belgeye onaylı metni gönderir. Diğer sekmeler boş perde altında kalır.
7. İlk paylaşımı başlatın. O girişimin istek ve başlangıç sinyalleri onaylı metni korur. Yeni mesajlar gösterilen sabit metni değiştirmez.
8. **Metni kaldır** boş perdeye döner. **Kilidi aç** ayrı ve onay gerektiren işlemdir. Hazırlık aşamasındaki **Önizlemeyi iptal et**, mevcut kilit durumunu açmaz.

Toplantı ayarları ve ölçümleri popup'taki açılabilir **Toplantı ayarları ve test ölçümleri** bölümüne taşındı.

## Temizleme ve yeniden onay

Önizleme bileti 5 dakika geçerlidir. Onaydan sonra gösterim için yeni bir 5 dakikalık süre başlar; kalan süre popup'ta gösterilir. Süre uzatmak için yeniden hazırlayıp onaylamak gerekir.

Şu durumlarda metin temizlenir; mevcut sunum perdesi korunur:

- Kullanıcının metni kaldırması veya yeniden manuel kilit uygulaması.
- Onaylı metnin bağlandığı ilk girişimden farklı bir paylaşım girişimi.
- Doğrulanmış bir toplantı kaynağından gelen iptal/hata veya yakalama bitişi.
- Yeni bir katılım kilidi uygulanması.
- Hedef WhatsApp belgesinin yenilenmesi, kapanması veya geri/ileri önbelleğine girmesi.
- Algılanmış paylaşımın kaynak sekmesinin kapanması veya yeniden yüklenmesi.
- Süre aşımı; Chrome yeniden başladığında veya uzantı yeniden yüklendiğinde geçici metin de kaybolur.

Aynı paylaşım girişiminin başlangıcı ikinci bir girişim sayılmaz. Daha önce tüketilmiş aynı katılım sinyali metni tekrar temizlemez. Farklı bir paylaşım başladığında eski onaylı içerik kendiliğinden geri gelmez.

Bir sekme kaldırma/perde yanıtı vermezse **Koruma doğrulanamadı** uyarısı korunur. Sekmeyi kontrol edip **Boş perdeyi yeniden uygula** ile yeniden deneyin. Gösterim belgesi değişmişse eski önizlemeyi tekrar onaylamak reddedilir.

## Saklama, yetki ve izin

- Taslak metin popup belleğinde tutulur. Önizleme bileti ve onaylı metin yalnızca `chrome.storage.session` içinde, geçici olarak tutulur. `storage.local`, `storage.sync`, loglar ve ağ isteklerine yazılmaz.
- Chrome'un session alanı bellekte tutulur; tarayıcı yeniden başlatılınca ve uzantı yeniden yüklenince temizlenir. Worker'ın uyuyup uyanması tek başına metni kaybettirmez. [Chrome storage belgesi](https://developer.chrome.com/docs/extensions/reference/api/storage)
- Yeni **alarms** izni, worker uyurken de süre sonunda temizleme yapabilmek içindir. WhatsApp belgesi ayrıca yerel süre denetimi yapar. Alarm gecikebilir; uyku dönüşünde süre ve belge yeniden kontrol edilir. [Chrome alarms belgesi](https://developer.chrome.com/docs/extensions/reference/api/alarms)
- Metin seçme, hazırlama ve onaylama isteklerini yalnızca eklenti arayüzü yapabilir. WhatsApp veya toplantı sayfası mesaj gösterme yetkisi kazanmaz.
- Onay, hedef sekme ile o belgenin geçici kimliğine bağlıdır. Yeni belge yalnızca kilit durumunu alır; eski metni yeniden istemez.
- Bütün kilit, onay, kaldırma ve toplantı geçişleri sıralanır. Eski revizyon, süresi dolmuş içerik veya temizlenmiş aynı revizyon metni yeniden gösteremez.
- Metin yalnızca hedefe gönderilir ve `textContent` ile çizilir. Bağlantı, resim veya çalıştırılabilir HTML oluşturulmaz. Gönderen, avatar ve zaman damgası otomatik eklenmez; seçtiğiniz metnin içindeki kişisel bilgileri önizlemede kontrol edin.

## Bilinen sınırlar

Algılanan paylaşım isteği veya etkin paylaşım sırasında metin hazırlama ve önizleme kapalıdır. Popup'taki taslak temizlenir. Otomasyon kapalıysa, izin kaldırılmışsa veya paylaşım masaüstü uygulamasından yapılıyorsa eklenti paylaşımı bilemeyebilir. Bu durumda önce paylaşımı kullanıcı durdurmalıdır. Popup ve pano tüm ekran paylaşımında izleyiciye görünebilir.

Paylaşım bitişi bütün uygulama yollarında garanti edilemez. Bitiş sinyali gelmezse **Metni kaldır**, süre sonu veya kaynak toplantı sekmesini kapatma temizleme yollarıdır. Hazırlık engeli de kaynak sekme kapatıldığında kalkar. İzin kaldırma etkin bir paylaşımın bittiği anlamına gelmez.

DOM onayı çizilmiş kare veya izleyici kaydı değildir. İlk kare güvenliği, gerçek görüşme ve ikinci cihaz kaydıyla ayrı doğrulanmalıdır.

## Canlı kabul denemesi

- İki WhatsApp sekmesinde yalnızca hedefin onaylı metni göstermesi.
- Yeni mesaj veya medya gelirken sabit metnin değişmemesi.
- HTML görünümlü yazı, emoji ve 1000 karakterlik metnin düz yazı kalması.
- Önizlemeden sonra hedef yenilendiğinde eski onayın reddedilmesi.
- Katıldıktan sonra metni hazırlayıp ilk paylaşımı başlatma; başlangıçta metnin korunması.
- İptal, bitiş, yeni paylaşım girişimi ve kaynak sekmeyi kapatmada boş perdeye dönüş.
- Metni kaldırma ve 5 dakikalık süre sonunun kilidi açmaması.
- Chrome yeniden başlatma, WhatsApp yenileme ve geri/ileri dönüşte eski metnin geri gelmemesi.
- Yanıtsız hedefte uyarı; yanıt tekrar geldiğinde yeniden doğrulama.
- Algılanmış paylaşımda taslak/önizlemenin temizlenmesi ve yeni metin hazırlamanın reddedilmesi.

Bu sürüm için bu canlı sonuçlar henüz beklenmektedir; önceki toplantı otomasyonu testleri yeni mesaj gösterimi kabulü olarak sayılmaz.
