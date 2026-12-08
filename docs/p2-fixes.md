# P2 düzeltmeleri — 0.7.2

8 Aralık 2026 tarihinde önceki incelemedeki üç P2 bulgusu ana dal olan `master` üzerinde giderildi.

## Bozuk koruma kaydı

Önceden geçersiz `perde.protectionState` kaydı, açık durum varsayımına dönüyordu. Artık bozuk kayıt kilitli duruma onarılır ve yeni revizyon saklanır. Böylece yeni WhatsApp belgeleri açık yanıt almaz; önceki onaylı mesaj da aynı revizyon üzerinden tekrar gönderilemez. Kullanıcı menüdeki normal onay akışıyla kilidi kaldırabilir.

Kayıt ilk okumada hiç yoksa mevcut ilk kurulum varsayılanı korunur. Başarılı bir okumadan sonra aynı worker içinde kaydın silinmesi ise güvenli onarım gerektirir. Başlangıç, okuma, onarım ve durum değişiklikleri aynı sırada çalışır; gecikmiş başlangıç yazısı daha yeni kilidi ezemez. Depolama veya revizyon doğrulanamıyorsa açık durum uydurulmaz; istek başarısız olur ve yeni belgenin doğrulama perdesi kalır.

## Meet köprüsü

İzole betik artık paylaşım gözlemcisinden olumlu yanıt almadan hazır kaydı göndermiyor. Her durum sorgusu ayrı kimlik ve süre sınırı kullanıyor; önceki başarılı cevap yeni sorgunun yerine geçmiyor. Sayfadaki yakalama yöntemi değiştirilmişse hazır sonucu verilmiyor. Worker, yalnızca izinli ve etkin Meet entegrasyonundaki tanımlı ana belgeyi kaydediyor.

Hazır kayıtları belge kimliğiyle tutuluyor ve sorgu aynı belgeye gönderiliyor. Eski sürümün yalnızca sekme numarasına dayanan kayıtları başarı kanıtı sayılmıyor. Sayfa/izole betiklerin farklı yükleme sıraları, geç yükleme, kurulamayabilen gözlemci ve yanıtsız durum test edildi. Bu bir işlevsellik denetimidir; sayfa mesajları kriptografik bir güven sınırı oluşturmaz. Yerel paylaşım çağrısı bekletilmez; orijinal promise, argüman, alıcı ve hata davranışı korunur.

## Taslak ve sekme olayları

Önceden herhangi bir sekmenin yenilenmesi veya kapanması popup'a genel taslak silme bildirimi gönderiyordu. Artık değişen sekme belirtiliyor. Popup, kendi seçili hedefiyle ilgisiz olayı atlıyor; taslak, önizleme metni ve onay bileti korunuyor. Worker'daki mevcut önizleme veya gösterim de ilgisiz sekme nedeniyle temizlenmiyor.

Hedef WhatsApp sekmesi değiştiğinde taslak/önizleme temizlenmeye devam eder. Etkin paylaşımın kaynak sekmesi kapandığında onaylı metin kaldırılır; kilit açılmaz. Paylaşım sinyallerinin genel geçersiz kılma davranışı korunur.

## Doğrulama

```powershell
npm test
node tests/p1.browser.mjs
node tests/daily.browser.mjs
```

21 yeni regresyon testiyle toplam **149 Node testi** ve mevcut **40 sentetik Chrome kontrolü** geçti. Yeni testler kayıt onarımını, eşzamanlı işlemleri, Meet köprüsünün iki tarafını, belge değişimini, worker yetki kontrollerini ve popup'ta taslak/önizleme korumasını kapsar. Chrome kontrolleri gerçek hesap kullanmaz; canlı Meet/WhatsApp kabulünün yerine geçmez.

## Canlı tekrar

1. Uzantıyı yeniden yükleyin, 0.7.2 sürümünü doğrulayın; WhatsApp ve toplantı sekmelerini yenileyin.
2. Meet açıkken Perde'den **Durumu denetle** çalıştırın. Köprü hazır görünmeli. Meet sayfasını yeniledikten sonra yeniden denetleyin; yeni belge doğrulanmalıdır.
3. Meet katılım kilidini ve bir paylaşım/bitirme döngüsünü deneyin. Paylaşım bittiğinde perde açık kalmalıdır.
4. Onaylı mesaj panelinde taslak veya önizleme hazırlayın. İlgisiz bir sekmeyi yenileyin/kapatın. Popup yeniden açılmadan aynı açık panelde metnin korunduğunu doğrulayın; popup'ın kapanması mevcut taslak temizleme kuralını çalıştırır. Gerekirse bu denemeyi popup sayfasını ayrı pencere olarak açarak yapın.
5. Seçili hedef WhatsApp sekmesi yenilenince önizleme geçersiz kalmalıdır. Yeni metin göstermek için hedefi yeniden denetleyip tekrar önizleyin.

Bozuk kayıt ve depolama hataları otomatik testlerde taklit edilir; canlı kullanıcı ayarlarını bozmak gerekmez. Yeni izin eklenmemiştir. İlk yayın karesinin gizliliği bu testlerle ayrıca kanıtlanmış sayılmaz.
