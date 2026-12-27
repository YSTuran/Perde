<p align="center">
  <img src="public/icons/perde-128.png" width="112" height="112" alt="Perde simgesi">
</p>

<h1 align="center">Perde</h1>

<p align="center">WhatsApp Web’de yanınızdakilerin ve ekranınızı paylaştığınız kişilerin neleri görebileceğini seçin.</p>

<p align="center"><strong>Teslim adayı 0.15.1</strong> · Chrome 116 ve üzeri · Türkçe / English</p>

[Kurulum](#kurulum) · [Sunum kilidi](#sunum-kilidi) · [Günlük profiller](#günlük-profiller) · [Onaylı mesaj](#onaylı-mesaj) · [Yama notları](#yama-notları)

## Sunum kilidi

![Solda izleyicinin gördüğü yeşil perde, sağda sunum kilidini doğrulayan uzantı menüsü](docs/store-assets/tr/01-presentation-lock.png)

1. Ekran paylaşımını açmadan önce Perde menüsünden **Sunumu kilitle** düğmesine basın. Aynı Chrome profilindeki WhatsApp Web sekmeleri örtülür. Windows ve Linux’ta `Alt+Shift+L`, macOS’ta `Command+Shift+L` aynı işi yapar.
2. **Durum özeti** bölümünü kontrol edin. Örneğin `2/2`, sorgulanan iki sekmenin de perdeyi uyguladığını bildirdiğini gösterir. Yanıt vermeyen bir sekme varsa paylaşmadan önce o sekmeyi kontrol edin.
3. Paylaşımı başlatın. Paylaşım sona erdiğinde perde yerinde kalır. Sohbetlerinize dönmek için menüden **Kilidi aç** işlemini onaylayın. Kısayola tekrar basmak kilidi korur.

**Otomatik kilit.** Toplantılar sekmesinde Google Meet, Zoom Web ve Microsoft Teams Web’i ayrı ayrı etkinleştirebilirsiniz. Her hizmet kendi site iznini ister. **Toplantıya katılırken de kilitle** seçeneği, WhatsApp’ı paylaşım seçicisini açmadan önce örter. WhatsApp henüz kilitlenmediyse sohbet, paylaşan kişinin yerel önizlemesinde kısa süre görünebilir. [İzleyici ve önizleme denemeleri](docs/kabul-matrisi.md)

## Günlük profiller

![Ortak alan profilinin önizlemesi. Listede adlar ve fotoğraflar maskeli, açık sohbette düz yazı okunabiliyor.](docs/store-assets/tr/02-privacy-profiles.png)

| Profil | Ekranda ne değişir? |
| --- | --- |
| **Kapalı** | Günlük maskeler kapanır. Sunum kilidi ayrıca kullanılabilir. |
| **Ortak alan** | Sohbet listesindeki adlar, fotoğraflar ve son mesaj önizlemeleri örtülür. Açık sohbetin başlığındaki kişisel bilgiler ve medya kartları gizlenir. Mesaj metinleri okunabilir. |
| **Yoğun gizlilik** | Mesaj metinleri, yazma taslağı, arama ve bilgi panelleri dâhil on günlük maskenin tümü uygulanır. |
| **Özel** | Listeden açık konuşmaya kadar gizlemek istediğiniz alanları tek tek seçersiniz. |

**Geçici göster** ile desteklenen bir öğeyi basılı tuttuğunuz sürece, en fazla sekiz saniye görebilirsiniz. İsteğe bağlı fareyle üzerine gelme önizlemesi üç saniye sürer. Sunum kilidi her iki gösterimi de kapatır. İsterseniz 1, 5 veya 15 dakikalık hareketsizlik kilidi seçebilir ve perdeyi açmak için yerel bir PIN belirleyebilirsiniz.

## Onaylı mesaj

![Yeşil perde üzerinde kullanıcının onayladığı tek bir atölye duyurusu](docs/store-assets/tr/03-approved-message.png)

Sunumda tek bir mesaj göstermek için paylaşımı başlatmadan önce **Sunum** sekmesini açın. Hedef WhatsApp sekmesini seçin, metni girin veya seçili metni alın. **Önizle** ile içeriği kontrol edip **Onayla ve göster** düğmesine basın. Metin o sekmede en fazla beş dakika görünür. Diğer WhatsApp sekmelerinde boş perde kalır. Hedef sekme yenilendiğinde veya algılanan paylaşım bittiğinde metin kaldırılır. [Onaylı mesajın çalışma biçimi](docs/approved-message.md)

<details>
<summary>İngilizce mağaza görsellerini görüntüle</summary>

![Presentation lock and tab verification](docs/store-assets/en/01-presentation-lock.png)

![Everyday privacy profile preview](docs/store-assets/en/02-privacy-profiles.png)

![Approved message on the presentation curtain](docs/store-assets/en/03-approved-message.png)

</details>

## Kurulum

### GitHub Releases üzerinden kurulum

Hazır paketi kurmak için Chrome 116 veya üzeri yeterlidir. Node.js kurmanız ya da projeyi derlemeniz gerekmez.

1. [Perde’nin GitHub Releases sayfasını](https://github.com/YSTuran/Perde/releases) açın ve kurmak istediğiniz sürümü seçin.
2. Sürümün **Assets** bölümünden Perde adını ve sürüm numarasını taşıyan ZIP’i indirin. Örneğin `v0.15.1` için kurulum dosyası **`perde-0.15.1.zip`** adını taşır. GitHub’ın aynı bölümde gösterdiği **Source code** arşivleri projenin kaynak kodunu içerir.
3. ZIP’in tamamını bilgisayarınızda kalıcı olarak tutacağınız bir klasöre çıkarın. Klasörü açtığınızda `manifest.json` dosyasını görmelisiniz.
4. Chrome’un adres çubuğuna `chrome://extensions` yazın. Sağ üstten **Geliştirici modu** seçeneğini açın ve **Paketlenmemiş öğe yükle** düğmesine tıklayın.
5. `manifest.json` dosyasını içeren **klasörü** seçin. Uzantı listesinde **Perde** göründüğünde kurulum tamamlanmıştır. Açık WhatsApp Web sekmelerini yenileyin. Perde menüsünden **Sunumu kilitle** düğmesine basarak yeşil perdenin geldiğini kontrol edebilirsiniz.

Chrome uzantıyı seçtiğiniz klasörden çalıştırır. Perde’yi kullandığınız sürece bu klasörü aynı konumda tutun.

**Kaynak koddan.** Aşağıdaki geliştirme komutlarıyla derleme yaptıktan sonra Chrome’da `dist/` klasörünü seçin. Uzantıyı güncellediğinizde **Yeniden yükle** düğmesine basın ve açık WhatsApp Web ile toplantı sekmelerini yenileyin. Kilit kısayolu atanmadıysa `chrome://extensions/shortcuts` sayfasından seçebilirsiniz.

## Gizlilik ve kapsam

Perde, WhatsApp Web sayfasının görünümünü değiştirir. Masaüstü bildirimleri ve sekme başlığındaki okunmamış mesaj sayısı görünmeye, bildirim sesleri duyulmaya devam edebilir. İlk kurulumda WhatsApp’ın masaüstü bildirimlerini Chrome’dan kapatmak için bir rehber bulunur.

Maskeleme tarayıcıda yapılır. Tercihler Chrome profilinde yerel olarak saklanır. Önizleme beş dakika geçerlidir. Onaydan sonra ayrı bir beş dakikalık gösterim süresi başlar. Metin geçici oturum belleğinde tutulur. **Numarayla sohbet aç** işleminde onayladığınız numara, açılan `wa.me` bağlantısıyla WhatsApp’a iletilir. [Gizlilik politikası (TR/EN)](docs/privacy-policy.md) · [İzin gerekçeleri](docs/store-permissions.md)

## Kaynaktan geliştirme

Derleme için depo kökünde Node.js 20 veya üzeri ve npm ile çalışın. Tarayıcı testleri için Node.js 22 veya üzeri ve yüklü Chrome gerekir. Komutlar Windows PowerShell içindir.

```powershell
npm.cmd ci
npm.cmd run build
```

`public/` manifesti ve arayüz dosyalarını, `src/` uzantının TypeScript kodunu, `tests/` birim ve tarayıcı testlerini içerir. Derleme, Chrome’a yüklenebilen dosyaları `dist/` altında toplar.

```powershell
npm.cmd run check
npm.cmd test
node --test --test-concurrency=2 tests/*.browser.mjs
```

## Teslim ZIP’i

Windows’ta PowerShell 7 ile depo kökünden çalıştırın. Betik, etiketteki kaynağı ve kilit dosyasındaki bağımlılıkları kullanarak `releases/perde-0.15.1.zip` üretir.

```powershell
pwsh -File scripts/package-release.ps1 v0.15.1
Get-FileHash -Algorithm SHA256 -LiteralPath releases/perde-0.15.1.zip
```

`v0.15.1` etiketi için paket kaynağı `4994e8e` commitidir. İki bağımsız derlemenin SHA-256 değeri `d4abb39a8208417fe77a8968e68e055a44e4fa296fea96d9dc4e34038245b0b5` olarak doğrulandı.

**0.15.1 doğrulaması.** Tip denetimi, 204 birim testi ve 17 tarayıcı test dosyası geçti. ZIP’ten çıkarılan uzantı temiz Chrome profilinde ilk kurulumu açtı ve dört simge boyutu yüklendi. Menüden kilitlemede örnek sohbet örtüldü ve Durum özeti 1/1 sekme onayı gösterdi. [Bakım notu ve paket kontrol kaydı](docs/bakim-notu.md)

**Canlı kabul testleri.** 0.15.0 kabul matrisinde 14 test kabul edildi, 2 test kısmi kaldı ve 1 test atlandı. İşletim sistemi izin istemediği için T05 kısmi kaldı. WA Web Plus kurulu olmadığı için T10 atlandı ve T16 yalnız Perde ile denendi. 0.15.1 adayında canlı toplantı denemeleri tekrarlanmadı. [T01–T17 kabul matrisi](docs/kabul-matrisi.md)

## Yama notları

Sürümler yeniden eskiye sıralanmıştır. Git’te teslim etiketi bulunan sürümler `v0.15.1` ve `v0.15.0`’dır. Önceki ara sürümler manifest geçmişi ve özellik belgelerinde kayıtlıdır.

### Teslim, menü ve kurulum

| Sürüm | Değişiklikler |
| --- | --- |
| **0.15.1** | Yeşil zeminli stor perde simgesi 16, 32, 48 ve 128 piksel olarak pakete eklendi. Menü ve kurulum ekranında aynı simge kullanılmaya başlandı. İki dilde mağaza açıklamaları, gizlilik politikası, izin gerekçeleri ve altı ekran görüntüsü hazırlandı. Etiketten ZIP üretimi, temiz profil kurulumu ve bakım adımları belgelendi. |
| **0.15.0** | Menü 520 × 600 piksel boyutunda **Gizlilik**, **Sunum**, **Toplantılar** ve **Durum özeti** sekmelerine ayrıldı. İlk kuruluma etkileşimli profil önizlemesi ve masaüstü bildirim rehberi eklendi. Arayüz Türkçe ve İngilizce oldu. İzinleri ayrı geri alma ve kilitle PIN’i koruyarak tercihleri sıfırlama eklendi. |
| **0.15.0 kapsamındaki diğer yenilikler** | Günlük maskelere basılı tutarak veya isteğe bağlı olarak fareyle geçici gösterim, hareketsizlik kilidi, yerel PIN ve kurtarma kodu eklendi. Ortak alan profilinde düz yazının üzerine gelince medya maskesinin yanıp sönmesi giderildi. Numarayla sohbet açma için doğrulama ve açık onay eklendi. Paylaşım kaynağı ve eşzamanlı toplantıların bitişi izlenmeye başlandı. T01–T17 kabul matrisi kapatıldı. |

### Günlük gizlilik ve WhatsApp Web uyumluluğu

| Sürüm | Değişiklikler |
| --- | --- |
| **0.14.2** | Açık sohbet yokken WhatsApp’ın yeni karşılama ekranı tanındı. Mesaj, medya ve taslak maskelerinin boş ekranda sayfayı doğrulama perdesi altında bırakması düzeltildi. |
| **0.14.1** | Günlük korumanın hangi aşamada doğrulanamadığını ayıran tanı bilgileri eklendi. Sekmeden yanıt alınamaması, sürüm uyuşmazlığı ve zaman aşımı ayrı raporlandı. |
| **0.14.0** | **Yoğun gizlilik** profili on maskeyi birlikte uygulamaya başladı. Profiller arasında geçişte kullanıcının Özel seçimleri korundu. |
| **0.13.0** | Kişi ve grup bilgi panelleri ile ilgili açılır pencereler için maske eklendi. Tanınan geri ve kapatma kontrolleri kullanılabilir kaldı. |
| **0.12.0** | Genel aramada ve konuşma içi aramada sorgu ve sonuçları gizleme eklendi. Arama alanına yazma ve temizleme işlemleri korundu. |
| **0.11.0** | Açık sohbette yazılan taslak ve yazma alanındaki önizlemeler için ayrı maske eklendi. Mesajı düzenleme ve gönderme çalışmaya devam etti. |
| **0.10.0** | Medya, dosya kartları ve açılan medya görüntüleyicisi için bağımsız maske eklendi. Ortak alan profiline medya koruması dâhil edildi. |
| **0.9.0** | Açık konuşmadaki mesaj metinleri, alıntılar, gönderen bilgileri ve bağlantı yazıları için maske eklendi. |
| **0.8.3** | Uzantı yeniden yüklendikten sonra eski WhatsApp belgesi kapanırken oluşan `Extension context invalidated` hatası ele alındı. |
| **0.8.2** | Başlıktaki tanınmayan ek öğeler ayrı ayrı gizlenmeye başladı. Tanınan düğmeler ve seçili isim/fotoğraf maskeleri kullanılabilir kaldı. |
| **0.8.1** | İç içe geçmiş ve farklı işaretler kullanan sohbet başlıklarının tanınması iyileştirildi. Uyarılar, doğrulanamayan başlık alanını belirtecek biçimde ayrıntılandırıldı. |
| **0.8.0** | Açık konuşmanın başlığında isim/alt bilgi ile profil fotoğrafını birbirinden bağımsız gizleme eklendi. Liste ve başlık için ayrı doğrulama sonuçları gösterildi. |
| **0.7.2** | Bozuk kilit kaydı güvenli biçimde kilitli duruma alınmaya başladı. Meet bağlantısı güncel belgeden doğrulandı. İlgisiz bir sekmenin kapanması veya yenilenmesi nedeniyle sunum taslağının silinmesi önlendi. |
| **0.7.1** | Açılır pencerelerin, tam ekran içeriğin ve geri/ileri geçişlerinin perdeyi aşmasına karşı düzeltmeler yapıldı. Tanınmayan liste öğeleri kapalı tutuldu. Mesaj temizliği, toplantı kaydı hataları ve yavaş sekme sorgularının yeni kilidi geciktirmesi veya engellemesi giderildi. |
| **0.7.0** | Günlük gizlilik profilleri ve sohbet listesinde kişi/grup adı, profil fotoğrafı ve son mesaj önizlemesini maskeleme eklendi. |

### Sunum kilidi ve toplantı entegrasyonları

| Sürüm | Değişiklikler |
| --- | --- |
| **0.6.0** | Seçilen metni önizleyip tek bir WhatsApp sekmesinde onayla gösterme eklendi. Beş dakikalık süre sonunda, hedef belge yenilendiğinde veya algılanan paylaşım bittiğinde boş perdeye dönüş sağlandı. |
| **0.5.0** | Microsoft Teams Web için ayrı site izni, paylaşım algılama, toplantıya katılırken kilitleme ve ölçüm raporu eklendi. Türkçe **Ayrıl** kontrolüyle katılım denendi. |
| **0.4.1** | Zoom’un Türkçe **Bitiş** düğmesi tanındı. Toplantıya girildiği hâlde katılım kilidinin uygulanmadığı durum düzeltildi. |
| **0.4.0** | Zoom Web entegrasyonu eklendi. Web istemcisinin iç çerçevesindeki paylaşım olayları, isteğe bağlı katılım kilidi ve Zoom’a özel ölçümler desteklendi. |
| **0.3.1** | Meet’in Türkçe **Görüşmeden çık** kontrolü tanındı. **Durumu denetle** düğmesine işlem durumu, tamamlanma zamanı ve yanıtsız denetimler için süre sınırı eklendi. |
| **0.3.0** | Google Meet’e **Toplantıya katılırken de kilitle** seçeneği eklendi. Paylaşım seçicisi açılmadan önce WhatsApp sekmelerinin örtülmesi sağlandı. |
| **0.2.1** | Meet paylaşım isteğinde kilitleme adımları kısaltıldı ve sekmelere paralel bildirim eklendi. İzin kontrolü, kilit kaydı ve sekmenin perdeyi uygulama süreleri oturumluk ölçümlerde ayrıştırıldı. |
| **0.2.0** | İsteğe bağlı Google Meet izni ve web üzerinden ekran paylaşımı algılama eklendi. Paylaşım girişiminde WhatsApp sekmeleri kilitlendi, iptal ve bitişte kilit korundu. |
| **0.1.0** | İlk Manifest V3 uzantısı hazırlandı. Menü ve klavye kısayoluyla aynı profildeki WhatsApp Web sekmelerini opak perdeyle kilitleme, sekme onaylarını toplama ve kullanıcı onayıyla kilidi açma eklendi. |

## Proje belgeleri

- [Türkçe ve İngilizce mağaza açıklamaları ve ekran görüntüleri](docs/store-listing.md)
- [Google Meet](docs/meet-feasibility.md), [Zoom Web](docs/zoom-feasibility.md) ve [Teams Web](docs/teams-feasibility.md) entegrasyon notları
- [Günlük gizlilik](docs/daily-privacy.md), [onaylı mesaj](docs/approved-message.md) ve [menü düzeni](docs/popup-menu.md)
