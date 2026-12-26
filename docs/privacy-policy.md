# Perde | Gizlilik politikası / Privacy policy

WhatsApp Web için Perde · 0.15.1 · [Read in English](#english)

## Türkçe

Perde, WhatsApp Web’de hangi bilgilerin ekranda görüneceğini denetlemenizi sağlar. Maskeleme tarayıcınızda çalışır. Perde sohbet arşivi oluşturmaz, geliştiriciye sohbet içeriği veya kullanım raporu göndermez. Reklam veya kullanım analizi için veri toplamaz ve kullanıcı verilerini satmaz.

### WhatsApp sayfası ve onaylı metin

Günlük profil, seçtiğiniz maskeleri uygulamak için sayfadaki sohbet listesini, adları, profil fotoğraflarını, mesaj ve medya öğelerini, taslak alanını, aramayı ve bilgi panellerini tanır. Sunum kilidi sayfayı opak bir perdeyle örter. Her iki özellik de ekrandaki görünümü değiştirir. Mesajların WhatsApp’taki içeriği aynı kalır.

Perdede bir metin göstermek isterseniz metni kendiniz girer veya seçtiğiniz WhatsApp sekmesinden alınmasını istersiniz. Taslak, uzantı menüsünün belleğinde tutulur. Önizleme beş dakika geçerlidir. Onay verdiğinizde beş dakikalık yeni bir gösterim süresi başlar. Metin, uzantının geçici oturum belleğinde tutulur ve yalnızca seçtiğiniz WhatsApp sekmesinde gösterilir. O sekmeyi paylaştığınız kişiler metni görebilir. Metni kendiniz kaldırabilirsiniz. Hedef sekmenin yenilenmesi veya algılanan paylaşımın bitmesi de gösterimi sona erdirir. Metin kalıcı ayarlara, Chrome eşitlemesine veya tanı kayıtlarına yazılmaz.

### Sekmeler, toplantılar ve tanı

Perde, kilidi uygulamak ve hangi sekmelerin yanıt verdiğini göstermek için WhatsApp Web sekmelerini adreslerine göre bulur. Durum menüsü, desteklenen toplantı adresleriyle eşleşen açık sekmeleri de sayabilir. Bir toplantı entegrasyonuna izin verirseniz Perde, o hizmetin web sayfasındaki paylaşım olaylarını ve tercih ederseniz toplantıya katılımı yerel olarak algılar. Ses, video veya paylaşılan ekran görüntülerini kaydetmez.

Perde oturum boyunca ilgili sekme ve belge kimliklerini kullanır. Toplantı tanısı, platform başına son 30 olayın türünü, zamanını, süresini ve varsa kaç sekmenin kilidi doğruladığını tutar. Bu kayıtlarda sohbet metni, kişi adı veya toplantı adresi bulunmaz. Kayıtları **Yardım ve tanı** bölümünden temizleyebilirsiniz. Chrome yeniden başlatıldığında geçici oturum verileri silinir.

### Tercihler ve PIN

Dil, günlük profil, kilit durumu ve otomatik kilit tercihleri Chrome profilinizde yerel olarak saklanır. Otomatik dil seçimi Chrome’un arayüz dilini kullanır. İsteğe bağlı hareketsizlik kilidini açarsanız Perde, Chrome’un bildirdiği etkin, boşta veya kilitli durumunu kullanır. PIN’i açarsanız PIN ve kurtarma kodunu doğrulamaya yarayan kayıtlar, hatalı deneme sayısı ve yeniden deneyebileceğiniz zaman yerel olarak saklanır. PIN’in veya kurtarma kodunun kendisi kaydedilmez.

Tercihleri değiştirebilir, isteğe bağlı izinleri geri alabilir ve PIN’i kendi ayarından kaldırabilirsiniz. Tercihleri sıfırlamak mevcut sunum kilidini ve PIN’i korur. Uzantıyı kaldırmak Perde’nin yerel ayarlarını da siler.

### Numarayla sohbet açma

Bu araca yazdığınız numara, işlemi onayladığınızda yeni sekmede açılan WhatsApp bağlantısının adresine eklenir (`https://wa.me/<numara>`). Böylece WhatsApp numarayı alır. Vazgeçerseniz bağlantı açılmaz. Perde numarayı ayarlarına veya tanı kayıtlarına yazmaz. Açılan adres Chrome geçmişinizde kalabilir.

## English

Perde lets you control what is visible in WhatsApp Web. Masking runs in your browser. Perde does not build a chat archive or send chat content or usage reports to the developer. It does not collect data for advertising or analytics, and it does not sell user data.

### WhatsApp content and approved text

Your everyday profile identifies parts of the page so it can apply the masks you choose. These can include the chat list, names, profile photos, messages, media, drafts, search and information panels. The presentation lock covers the page with an opaque curtain. Both features change what appears on screen and leave the original WhatsApp messages intact.

To show text on the curtain, type it yourself or ask Perde to read your selection from a WhatsApp tab you choose. The draft stays in the extension menu’s memory. A preview is valid for five minutes. Approving it starts a separate five-minute display period. Perde keeps the text in temporary extension session storage and displays it only in the WhatsApp tab you selected. People you share that tab with can see the text. You can remove it yourself. Reloading the target tab or ending a share that Perde detects also clears the display. Perde keeps the text out of persistent settings, Chrome sync and diagnostic logs.

### Tabs, meetings and diagnostics

Perde finds WhatsApp Web tabs by address to apply the lock and report which tabs have acknowledged it. The status menu can also count open tabs that match supported meeting addresses. If you grant access to a meeting service, Perde detects screen-sharing events on that service’s web pages locally. You can also enable detection for joining a meeting. Perde does not record audio, video or the contents of your shared screen.

Perde uses tab and document identifiers during the session. Meeting diagnostics keep the last 30 events per service, including event type, time, duration and, when available, the number of tabs that acknowledged the lock. These records exclude chat text, contact names and meeting URLs. You can clear them in the help and diagnostics section. Restarting Chrome clears temporary session data.

### Preferences and PIN

Your Chrome profile stores your language, everyday profile, lock state and automatic locking preferences locally. Automatic language selection uses Chrome’s interface language. If you enable the inactivity lock, Perde uses the active, idle or locked state reported by Chrome. If you set a PIN, Perde stores verification data for the PIN and recovery code, the failed attempt count and the time you can retry. It does not store the PIN or recovery code itself.

You can change your preferences, revoke optional permissions and remove your PIN in its settings. Resetting preferences preserves the current presentation lock and PIN. Uninstalling the extension removes Perde’s local settings.

### Opening a chat by number

When you confirm, the phone number you entered becomes part of the WhatsApp address opened in a new tab (`https://wa.me/<number>`). WhatsApp receives the number through that link. Cancelling leaves the link unopened. Perde does not save the number in settings or diagnostic logs. The address you opened may remain in Chrome’s browsing history.
