# P1 güvenlik ve dayanıklılık düzeltmeleri — 0.7.1

Bu sürümün ardından kalan üç P2 bulgusu [0.7.2 düzeltmelerinde](p2-fixes.md) ele alındı.

8 Aralık 2026 tarihinde altı P1 bulgusu için düzeltme ve regresyon testleri eklendi. Çalışma deponun ana dalı olan `master` üzerindedir.

| Bulgu | Yeni davranış | Doğrulama |
| --- | --- | --- |
| Modal pencere, popover ve tam ekran içeriği normal z-index perdesini aşabiliyordu. | Perde yerel popover üst katmanında açılır. WhatsApp gövdesi, alt öğeleri ve arka planları CSS ile ayrıca gizlenir. Üst katman açılamazsa başarılı kilit onayı verilmez. | Chrome'da kilitten önce ve sonra açılan modal/popover, tam ekran ve onaylı metin; başarısız üst katman için içerik betiği testi. |
| BFCache geri dönüşünde eski açık sayfa, worker yanıtı gelene kadar görünüyordu. | Sayfadan çıkarken ve önbellekten dönerken doğrulama perdesi uygulanır. Eski başlangıç/geri dönüş yanıtları daha yeni durumu değiştiremez. | Gerçek geri/ileri geçmiş geçişi; bekleyen, başarısız ve gecikmiş worker yanıtları. |
| Satır rolü kaybolunca avatar maskesi kalkıyor, diğer satırlar nedeniyle durum hazır kalıyordu. | Tanıma kuralına uymayan tüm liste dalları gizli kalır. Eksik alanlar kısmi veya kapalı durum üretir. | Rolü kaldırılan satır, sıfır tanımlayıcıyla eklenen yeni alan, sanal liste kabuğu ve profili kapatma. |
| Mesaj temizliği hatası manuel/kısayol kilidini durduruyordu. | Yeni kilit revizyonu önce saklanır ve metinsiz olarak sekmelere gönderilir. Oturum/alarm temizliği sonra denenir. Eski metin revizyonu tekrar kullanılamaz. | Oturum okuma/silme ve alarm hataları; iki kilit girişi; controller yeniden oluşturulduğunda eski mesajın gönderilmemesi. |
| Katılım kaydının yazılamaması, saklanan kilidin sekmelere ulaşmasını durduruyordu. | Yardımcı kayıt hatası kilit teslimini iptal etmez. Sınırlı worker belleği, aynı katılımın tekrarlarını oturum okuma/yazma hatalarında ayırır. | Meet, Zoom ve Teams için okuma/yazma hatası; kilit teslimi ve manuel açma sonrası aynı katılımın tekrarı. |
| Yavaş hedef/durum/seçim sorguları kilit kuyruğunu bekletiyordu. | Sekme sorguları kritik kuyruk dışında beklenir. Durum temizliği aynı mesaj/revizyon hâlâ geçerliyse yapılır; kilit değişirken gelen eski seçim reddedilir. | Dört sorgu türü bekletilirken manuel ve toplantı kilidi; gecikmiş başarısız durum sorgusu sırasında yeni mesaj onayı. |

## Otomatik kontroller

```powershell
npm test
node tests/p1.browser.mjs
node tests/daily.browser.mjs
```

128 Node testi, 18 yeni P1 Chrome kontrolü ve mevcut 22 günlük gizlilik Chrome kontrolü başarılıdır. Tarayıcı testleri Node.js 22+ ve Chrome gerektirir; gerekirse `PERDE_CHROME_PATH` verilebilir. Kendi geçici profillerini ve yapay sohbet içeriklerini kullanır; kullanıcının tarayıcı profiline bağlanmazlar. Gerçek Chrome çizimi, fullscreen, modal/popover ve BFCache kullanılır; uzantı mesaj API'leri taklittir. Ekran görüntülerinin yolları test çıktısında bulunur. Tam ekran onaylı mesaj ve kapalı perde görüntüleri ayrıca gözle incelenmiştir.

## Canlı tekrar

1. `chrome://extensions` üzerinden Perde'yi yeniden yükleyin. WhatsApp ve açık toplantı sekmelerini yenileyin.
2. WhatsApp'ta bir medya görüntüleyicisi veya tam ekran içerik açıkken manuel kilidi ve kısayolu deneyin. İçerik gizlenmeli; kilit yalnızca açık onayla kaldırılmalıdır.
3. WhatsApp sekmesinden başka bir sayfaya gidin. Başka bir WhatsApp sekmesinden kilidi uygulayın, ilk sekmede geri dönün. Açık sohbetin eski görüntüsü yerine perde görünmelidir.
4. Ortak alan profilinde listeyi kaydırın ve yeni satırlar oluşmasını sağlayın. Tanınmayan alan gizli kalmalı; durum doğrulanmadıysa günlük profili kapatma yolu çalışmalıdır.
5. Onaylı metni gösterin; ardından manuel kilit uygulayın. Metin kaldırılmalı, boş perde kalmalıdır. Meet/Zoom/Teams katılım ve paylaşım kilidini kısa birer denemeyle yeniden kontrol edin.

Bu sürüm için canlı WhatsApp/toplantı kabulü henüz yapılmadı. Sentetik kontroller, karşı tarafa giden ilk video karesinin ölçümü değildir. Günlük profil hâlâ yalnızca sohbet listesini kapsar. Oturum kaydı başarısızken worker da kapanırsa bellekteki katılım kaydı kaybolabilir; sonraki katılım sinyali güvenli yönde yeniden kilitleyebilir. Bu çalışma altı P1 bulgusunu kapsar; önceki incelemedeki P2 maddeleri ayrı iş olarak durur.
