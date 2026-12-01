# Perde

Perde, WhatsApp Web icin gunluk gizlilik ve ekran paylasimi korumasi saglamayi hedefleyen bir Chrome Manifest V3 eklentisidir.

Bu depo şu anda temel güvenlik iskeletini ve Google Meet fizibilite prototipini içerir:

- Popup'tan manuel sunum kilidi
- Yalnizca kilitleyen Chrome klavye kisayolu
- Ayni profildeki WhatsApp Web sekmelerine merkezi durum yayini
- Yeni veya yenilenen belgede durum dogrulanana kadar opak baslangic perdesi
- Yanitsiz sekmeler icin acik dogrulama sonucu
- Kilidi acmadan once ikinci kullanici onayi
- Kullanıcı isteğiyle verilen Google Meet site izni
- Meet ekran paylaşımı girişiminde otomatik kilit sinyali
- Açık Meet sekmeleri için erken yükleme/yenileme doğrulaması

Google Meet desteği henüz ilk kare canlı testini geçmemiş bir fizibilite prototipidir. Günlük maskeleme profilleri, onaylı mesaj görünümü, PIN, hareketsizlik ve Zoom/Teams otomasyonu sonraki aşamalardır.

Canlı Google Meet test adımları için [`docs/meet-feasibility.md`](docs/meet-feasibility.md) dosyasını kullanın.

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

Bu ilk surum yalnizca WhatsApp Web sayfasini kapatir. Isletim sistemi bildirimlerini, sesi, baska Chrome profillerini, yerel WhatsApp uygulamasini veya toplantida gorunen Chrome arac cubugunu gizlemez. Toplanti otomasyonu henuz uygulanmamistir; sunumdan once manuel kilit kullanilmalidir.

