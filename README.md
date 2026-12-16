# Ticaret Defteri — canlı fiyatlı kurulum

Bu repo iki parçadan oluşur:

- **docs/** → uygulama (`index.html`) + fiyat dosyası (`prices.json`). GitHub Pages burayı yayınlar.
- **scraper/** + **.github/workflows/** → her **10 dakikada** tüm siteleri okuyup `docs/prices.json`'u güncelleyen toplayıcı.

Uygulama aynı adresteki `prices.json`'u okur (CORS sorunu olmaz), 10 dk'da bir ve **🔄 Şimdi Güncelle** butonuyla tazeler. KnightPin ayrıca uygulamanın içinde canlı API'den güncellenir.

---

## Kurulum (tek seferlik, ~5 dk)

### 1) Repo oluştur
- GitHub'da **New repository** → ad: `ticaret-defteri` (Public olsun; GitHub Pages ücretsiz çalışsın).
- Bu klasördeki tüm dosyaları repoya yükle (sürükle-bırak ya da `git push`). Klasör yapısı aynen korunmalı:
  ```
  docs/index.html
  docs/prices.json
  scraper/scrape.mjs
  scraper/parser.mjs
  scraper/package.json
  .github/workflows/update-prices.yml
  ```

### 2) GitHub Pages'i aç
- Repo → **Settings → Pages**
- **Source: Deploy from a branch**, **Branch: main**, **Folder: /docs** → Save.
- Birkaç dk sonra uygulaman şu adreste yayına girer:
  `https://<kullanıcı-adın>.github.io/ticaret-defteri/`

### 3) Actions'ı aç (otomatik güncelleme)
- Repo → **Actions** sekmesi → "I understand my workflows, enable them" (çıkarsa) → onayla.
- Repo → **Settings → Actions → General → Workflow permissions** → **Read and write permissions** seç → Save. *(Bot'un prices.json'u commit'leyebilmesi için şart.)*
- İlk çalıştırmayı elle tetikle: **Actions → "KO fiyat güncelle" → Run workflow**.
- Bundan sonra her 10 dakikada kendiliğinden çalışır.

---

## Kullanım
- Uygulamayı Pages adresinden aç; **📈 Piyasa** ekranında en yüksek alıcı / en ucuz satıcı görünür.
- İstediğin an üstteki **🔄 güncelle** ya da Piyasa'daki **🔄 Şimdi Güncelle** butonuna bas.
- Uygulamayı bilgisayarına indirip `index.html` olarak da açabilirsin; o durumda `prices.json` yanında yoksa sadece KnightPin canlı gelir.

## Notlar
- **KnightPin** verisi resmi ücretsiz API'den gelir, her zaman çalışır.
- Diğer siteler render edilerek okunur. Bir site düzenini değiştirirse o satır `—` görünebilir; `scraper/parser.mjs` içindeki o sitenin ayarı güncellenince düzelir.
- GitHub, 60 gün hiç commit olmayan repoda zamanlanmış Action'ları durdurabilir; ara sıra repoya dokunman yeter (zaten bot commit'liyor).
- Cron UTC'dir ve yoğunlukta birkaç dakika gecikebilir; "tam 10 dk" garanti değildir ama yaklaşık öyle çalışır.
- `prices.json`'daki `satis` = sen alırken ödediğin, `alis` = sen satarken sana ödenen (1 GB, TL).
