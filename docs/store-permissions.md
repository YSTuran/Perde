# Chrome Web Store izin gerekçeleri

Perde 0.15.1 için mağaza panelinde kullanılacak Türkçe ve İngilizce metinler. İzin adları ve alan adı kalıpları [manifest dosyasındaki](../public/manifest.json) değerlerle eşleşir.

## Tek amaç / Single purpose

**TR** — Kullanıcının günlük kullanımda ve sunum sırasında WhatsApp Web sekmelerinde hangi sohbet bilgilerinin görüneceğini denetlemesini sağlamak.

**EN** — Give users control over which chat information is visible in their WhatsApp Web tabs during everyday use and presentations.

## Uzantı izinleri

| İzin | Türkçe gerekçe | English justification |
| --- | --- | --- |
| `scripting` | Kullanıcı bir toplantı hizmetini etkinleştirip izin verdiğinde Perde, paketle gelen betikleri o hizmetin web sayfalarında çalışacak şekilde kaydeder. Betikler paylaşım ve isteğe bağlı katılım kilidini tetikler. Entegrasyon kapatıldığında betik kaydı kaldırılır. | When the user enables and grants access to a meeting service, Perde registers its bundled scripts for that service’s web pages. The scripts trigger the sharing lock and optional lock on join. Disabling the integration removes the registration. |
| `storage` | Kilit durumunu, günlük maskeleri, dili ve varsa PIN doğrulama verilerini bu Chrome profilinde saklar. Önizlenen veya onaylanan metni, sekme ve belge kimliklerini ve toplantı tanı kayıtlarını geçici oturum alanında tutar. | Stores the lock state, everyday masks, language and optional PIN verification data in this Chrome profile. Previewed or approved text, tab and document identifiers and meeting diagnostics use temporary session storage. |
| `tabs` | Perde, açık WhatsApp sekmelerini URL ile bulur ve onaylı metni göstermeden önce hedef sekmenin adresini doğrular. Durum menüsü desteklenen toplantı adresleriyle eşleşen sekmeleri, ilgili toplantı için site izni verilmeden önce de sayabilir. Bu işlem gezinme geçmişi oluşturmaz. | Finds open WhatsApp tabs by URL and checks the target tab’s address before showing approved text. The status menu can also count open tabs matching supported meeting addresses before the user grants site access to that meeting service. Perde does not build a browsing history. |
| `alarms` | Geçici metnin süresi dolduğunda arka plan hizmetini uyandırıp önizlemeyi veya onaylı gösterimi temizler. | Wakes the background service at expiry so it can clear a preview or an approved text display. |
| `idle` (isteğe bağlı / optional) | Kullanıcı hareketsizlik kilidini seçerse Chrome’un boşta veya kilitli durumunu bildirir. Perde seçilen süre dolduğunda veya bilgisayar kilitlendiğinde WhatsApp sekmelerini örter. | If the user enables the inactivity lock, Chrome reports when the device is idle or locked. Perde covers the WhatsApp tabs after the selected idle interval or when the device locks. |

## Site erişimi / Host permissions

| Kapsam | Türkçe gerekçe | English justification |
| --- | --- | --- |
| `https://web.whatsapp.com/*` (gerekli / required) | Sayfa açılırken kayıtlı kilidi uygular, seçili alanları maskeler ve sonucu menüye bildirir. Kullanıcı isterse seçtiği metni önizlemeye alır ve onayından sonra hedef belgede gösterir. | Applies the saved lock as the page opens, masks selected areas and reports the result to the menu. At the user’s request, it reads their selected text for a preview and displays it in the target document after approval. |
| `https://meet.google.com/*` (isteğe bağlı / optional) | Google Meet’in web sayfasındaki paylaşım olaylarını ve seçildiyse toplantıya katılımı algılayıp WhatsApp sekmelerini kilitler. | Detects sharing events and, if selected, joining a call on Google Meet’s web page so Perde can lock WhatsApp tabs. |
| `https://*.zoom.us/*` (isteğe bağlı / optional) | Zoom web istemcisi farklı Zoom alt alanlarında ve iç çerçevelerde çalışabilir. Paketli betikler `app.zoom.us` ve Zoom’un `/wc` istemci yollarında paylaşımı ve isteğe bağlı katılımı algılar. | The Zoom web client can run on different Zoom subdomains and in nested frames. Bundled scripts detect sharing and optional meeting entry on `app.zoom.us` and Zoom’s `/wc` client paths. |
| `https://teams.microsoft.com/*`, `https://teams.live.com/*`, `https://teams.cloud.microsoft/*` (isteğe bağlı / optional) | Teams Web için desteklenen üç adres tek seçenekle yetkilendirilir. Perde, toplantı sayfasında veya ilgili iç çerçevede paylaşımı ve isteğe bağlı katılımı algılayarak WhatsApp’ı kilitler. | One Teams Web option requests access to these three supported hosts. Perde detects sharing and optional meeting entry in the meeting page or its matching frames to lock WhatsApp. |

## Uzak kod / Remote code

**TR** — Çalıştırılan uzantı betikleri teslim paketine dahildir. Perde uzak bir sunucudan çalıştırılabilir kod yüklemez. Kullanıcı onayıyla WhatsApp sohbet bağlantısını yeni sekmede açmak normal bir sayfa gezinmesidir.

**EN** — All extension scripts ship in the package. Perde does not load executable code from a remote server. Opening a WhatsApp chat link in a new tab is a user-confirmed navigation.

## Mağaza beyanını hazırlarken

Yerel işlemleri de beyana dahil edin. Maskeler sayfa içeriğini işler. Onaylı mesaj özelliği seçilen kişisel iletiyi geçici olarak tutar. **Numarayla sohbet aç** özelliği, onaylanan numarayı `wa.me` adresi üzerinden WhatsApp’a iletir. Bu üç akış ve saklama süreleri [iki dilli gizlilik politikasında](privacy-policy.md) açıklanmıştır. Başvuru sırasında politika için herkesin erişebildiği bir bağlantı girin. [Chrome Web Store gizlilik alanları](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [Google’ın yerel veri işlemeye ilişkin açıklaması](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)

`tabs` izninin kapsamı gönderimden önce yeniden değerlendirilebilir. Eşleşen bir siteye erişim izni de o sitenin sekme adresini okumaya yeter. Genel izni daraltmak için, site izni verilmemiş toplantıları sayan mevcut menü davranışı ayrıca ele alınmalıdır. [Chrome Tabs API izinleri](https://developer.chrome.com/docs/extensions/reference/api/tabs#permissions)
