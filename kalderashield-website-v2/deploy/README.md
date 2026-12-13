# KalderaShield v2 — yayına alma

Bu klasör, sitenin **VPS'te nginx altında** nasıl yayınlanacağını tanımlar.
Site tamamen statiktir: sunucuda Node, PHP, veritabanı çalışmaz.

> `preview.cjs` bir **geliştirme sunucusudur**. TLS yok, sıkıştırma yok, cache
> yok, tek thread. Üretimde kullanılmaz; üretimde nginx kullanılır.

---

## 1. Yerelde üret ve doğrula

```bash
# 109 sayfa + sitemap + nginx redirect bloğu
node kalderashield-website-v2/scripts/build-v2.cjs
node kalderashield-website-v2/scripts/build-redirects.cjs

# 8 kapı: sözdizimi, lisans, dil/RTL, SEO + JSON-LD, link güvenliği,
# sitemap, canlı HTTP + güvenlik başlıkları, v1'e dokunulmama
node kalderashield-website-v2/scripts/check-v2.cjs

# Yayınlanan test sayısı gerçekten suite ile aynı mı
node kalderashield-website-v2/scripts/check-claims.cjs
```

Gözle bakmak için:

```bash
node kalderashield-website-v2/preview.cjs      # http://127.0.0.1:4173
```

`check-v2` ve `check-claims` **commit'ten önce** geçmelidir; CI aynı komutları
çalıştırır ve üretilen ağacın commit'le birebir aynı olduğunu doğrular.

---

## 2. Sunucuya gönder

Tercih edilen yol `rsync` (silinen dosyaları da temizler):

```bash
rsync -avz --delete \
  --exclude '.well-known/acme-challenge/' \
  --exclude 'scripts/' --exclude 'templates/' --exclude 'i18n/' --exclude 'README.md' \
  kalderashield-website-v2/ kullanici@SUNUCU:/var/www/kalderashield/
```

`--delete` burada güvenli: hedef dizin yalnızca bu sitenin ağacını içerir.
ACME challenge dizini hariç tutulur ki sertifika yenileme sırasında silinmesin.

`deploy/` **bilerek** kopyalanır: nginx dosyaları sunucuda buradan alınır
(`/var/www/kalderashield/deploy/nginx/`). Web'den erişilemez, çünkü config
`/deploy/` için 404 döner.

### Promo video (takip edilmez)

`assets/video/kalderashield-promo.mp4` **git'te değildir** — repo kuralı
(`audit:repo-size`): medya baytları sürüm kontrolüne girmez, işaretleme ve 12
altyazı dosyası girer. Bu yüzden:

- çağrılan klonda video **yoktur**; `rsync` onu da göndermez,
- sunucuda eski dosya `--delete` ile silinir.

Yayından **önce** dosyanın çalışma ağacında olduğundan emin ol:

```bash
ls -lh kalderashield-website-v2/assets/video/kalderashield-promo.mp4
# beklenen: ~2.6 MB, 1280x720, H.264
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,codec_name \
  -of default=nw=1 kalderashield-website-v2/assets/video/kalderashield-promo.mp4
```

Dosya yoksa kaynağından (Remotion projesinin render çıktısı, `.tmp/` altındaki
1080p kopya) yerine koy. Yükleme sonrası kontrol:

```bash
curl -sIo /dev/null -w '%{http_code} %{content_type} %{size_download}\n' \
  -r 0-1023 https://kalderashield.com/assets/video/kalderashield-promo.mp4
# beklenen: 206 video/mp4 1024
```

`check-v2` video yoksa Range testini atlar (CI böyle çalışır), varsa 206
bekler. Altyazılar (`.vtt`) ve poster takip edilir, yani onlar her klonda
mevcuttur.

Alternatif (rsync yoksa):

```bash
tar -czf /tmp/kalderashield-site.tar.gz -C kalderashield-website-v2 .
scp /tmp/kalderashield-site.tar.gz kullanici@SUNUCU:/tmp/
ssh kullanici@SUNUCU
sudo tar -xzf /tmp/kalderashield-site.tar.gz -C /var/www/kalderashield/
sudo chown -R www-data:www-data /var/www/kalderashield/
```

`deploy/`, `scripts/`, `templates/` ve `i18n/` dizinleri de kopyalanır; zararsız
ama istenirse `--exclude` ile dışarıda bırakılabilir. Kaynakların sunucuda
durması bir sorun değil, sadece gereksiz yer kaplar.

---

## 3. nginx (bir kez)

Bu sunucunun topolojisi standart değil: **443 portu nginx'e ait değil.** Önde
TLS'i taşıyan bir katman var, nginx'e `127.0.0.1:8443` üzerinden PROXY protokolü
ile bağlanıyor ve sertifikayı nginx sonlandırıyor. Bu yüzden config'deki
`listen 127.0.0.1:8443 ... proxy_protocol` satırları **bilerek** böyle;
`listen 443` yapılırsa site açılmaz (443 zaten dolu).

Belge kökü **`/var/www/kalderashield`** (`.com` yok). Certbot'un webroot'u bu
makinede `/var/www/certbot`; config onu koruyor.

### 3.0 Önce keşif (salt okunur)

```bash
nginx -v
ss -ltnp | grep -E ':(80|443|8443)\b'
ls -l /etc/nginx/sites-enabled/
sudo nginx -T | grep -n "server_name .*kalderashield"
sudo ls -l /etc/letsencrypt/live/kalderashield.com/
```

Bu çıktı, 443'ü kimin tuttuğunu ve geri dönüş için neyi saklaman gerektiğini
söyler. `kalderashield.com` symlink'i zaten varsa yeni symlink gerekmez.

### 3.1 Uygula

Dosyalar rsync ile `/var/www/kalderashield/deploy/nginx/` altına gelmiş olmalı.

```bash
# 0) yedek — geri dönüş için
sudo cp -a /etc/nginx/sites-available/kalderashield.com /root/kalderashield.com.nginx.bak

# 1) yeni dosyalar
sudo cp /var/www/kalderashield/deploy/nginx/kalderashield.com.conf /etc/nginx/sites-available/kalderashield.com
sudo cp /var/www/kalderashield/deploy/nginx/security-headers.conf  /etc/nginx/snippets/kalderashield-headers.conf
sudo cp /var/www/kalderashield/deploy/nginx/redirects.conf         /etc/nginx/snippets/kalderashield-v1-redirects.conf

# 2) sadece test — reload YOK
sudo nginx -t
```

`nginx -t` **"syntax is ok"** demeden reload etme. Hata verirse:

```bash
# geri al
sudo cp -a /root/kalderashield.com.nginx.bak /etc/nginx/sites-available/kalderashield.com
sudo nginx -t && sudo systemctl reload nginx
```

Test geçtiyse:

```bash
sudo systemctl reload nginx
```

### 3.2 Doğrula

```bash
curl -sI https://kalderashield.com/ | grep -Ei 'strict-transport|content-security|x-frame|referrer|permissions'
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://www.kalderashield.com/
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://kalderashield.com/en/urun/passkeys/
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://kalderashield.com/tr/platformlar/windows/
curl -sI https://kalderashield.com/assets/css/base.css | grep -i cache-control
```

Beklenen: güvenlik başlıkları görünür, www → 301 apex, eski URL'ler 301,
`base.css` → `no-cache`.

### 3.3 HSTS'i kalıcı yap

`security-headers.conf` ilk yayında `max-age=300` gönderir: yanlış bir başlık
beş dakikada düzelir, bir yılda düzelmez. Yukarıdaki kontroller geçtikten
sonra repoda bu değeri `31536000` yap, dosyayı tekrar kopyala ve reload et:

```bash
sed -i 's/max-age=300/max-age=31536000/' kalderashield-website-v2/deploy/nginx/security-headers.conf
sudo cp kalderashield-website-v2/deploy/nginx/security-headers.conf /etc/nginx/snippets/kalderashield-headers.conf
sudo nginx -t && sudo systemctl reload nginx
```

`includeSubDomains` **kullanılmıyor**: `mail.` ve `hy.` alt alan adlarının
sertifikaları ana adla eşleşmiyor; `includeSubDomains` onları da HTTPS'e
zorlayıp iki servisi de kırardı.


Sertifika (DNS `kalderashield.com` ve `www.kalderashield.com` bu sunucuya
bakıyorken):

```bash
sudo certbot --nginx -d kalderashield.com -d www.kalderashield.com
```

`certbot` iki `ssl_certificate` yolunu da yazar ve yenileme zamanlayıcısını kurar.

Notlar:

- HTTP/2 `listen 443 ssl http2;` ile açılır. `http2 on;` yalnızca nginx ≥ 1.25.1
  sürümünde vardır ve Debian 12 / Ubuntu 22.04'ün getirdiği 1.22 / 1.18'de
  `nginx -t` hatası verir — o durumda reload hiç çalışmaz, eski konfigürasyon
  yeni dosyaları sunmaya devam eder. Sunucuda `nginx -v` ile sürümü doğrula.
- Brotli modülü kuruluysa `gzip` bloğunun yanına `brotli on;` eklenebilir;
  gzip fallback olarak kalmalı.
- Başlık seti `security-headers.conf` içinde tek yerde durur ve her
  `location`'da ayrıca `include` edilir: nginx bir location'da `add_header`
  gördüğünde üst seviyeden miras almayı bırakır.

---

## 4. Yayın sonrası doğrulama

```bash
# 1) Sürüm ve test sayısı
curl -s https://kalderashield.com/ | grep -o 'data-site-version="[^"]*"\|x-test-count" content="[0-9]*"'
# beklenen: data-site-version="<site.config.json release.desktop>" ve test sayısı

# 2) Güvenlik başlıkları (hepsi görünmeli)
curl -sI https://kalderashield.com/ | grep -Ei 'strict-transport|content-security|x-frame|referrer|permissions|cross-origin'

# 3) eski URL yönlendirmeleri (301 beklenir)
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://kalderashield.com/en/urun/passkeys/
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://kalderashield.com/tr/platformlar/windows/
curl -sIo /dev/null -w '%{http_code} %{redirect_url}\n' https://kalderashield.com/guvenlik/dogrulama/

# 4) 404 gerçekten 404 ve sayfa şablonlu mu
curl -sIo /dev/null -w '%{http_code} %{content_type}\n' https://kalderashield.com/olmayan-sayfa

# 5) sitemap ve robots
curl -s https://kalderashield.com/sitemap.xml | grep -c '<loc>'
curl -s https://kalderashield.com/robots.txt | tail -3
```

---

## 5. Geri alma

Site statik olduğu için geri alma bir önceki ağacı geri koymaktır:

```bash
# yayın öncesi yedek
sudo tar -czf /var/backups/kalderashield-site-$(date +%F).tar.gz -C /var/www/kalderashield .

# geri alma
sudo rm -rf /var/www/kalderashield/*
sudo tar -xzf /var/backups/kalderashield-site-YYYY-MM-DD.tar.gz -C /var/www/kalderashield/
```

nginx konfigürasyonu değiştiyse `git revert` + `nginx -t` + reload gerekir.

---

## 6. Sürüm çıkarmak

Yayınlanan tüm sayılar `site.config.json` içinde:

```json
"release": { "desktop": "7.1.11", "extension": "7.1.12.0" },
"claims":  { "tests": 2611, "testFiles": 277, "rustTests": 118, "fuzzTests": 37, "lineCoverage": 90 }
```

Yeni sürümde **tek dosya** güncellenir, sonra:

```bash
node kalderashield-website-v2/scripts/build-v2.cjs
node kalderashield-website-v2/scripts/check-v2.cjs
node kalderashield-website-v2/scripts/check-claims.cjs
```

`check-claims` test sayısını gerçek suite ile karşılaştırır; sayı değişmişse
`site.config.json` güncellenmeden kapı geçmez. Sözlüklerdeki `{{VERSION}}` ve
`{{TESTCOUNT}}` yer tutucuları `applyClaims()` tarafından doldurulur, yani 12
dildeki 114 sürüm metnini elle düzenlemek gerekmez.

---

## 7. v1 → v2 yönlendirmeleri

v1'de kök dizin Türkçeydi ve İngilizce `/en/` altındaydı; v2'de kök İngilizce,
Türkçe `/tr/` altında. Ayrıca v1'de dil başına 24 sayfa vardı, v2'de 9.

- `/en/*` → `/*` (İngilizce köke taşındı)
- `/<dil>/urun/<detay>/` → `/<dil>/urun/` (ürün sayfaları tek sayfada birleşti)
- `/<dil>/platformlar/<detay>/` → `/<dil>/download/`
- `/<dil>/guvenlik/<detay>/` → `/<dil>/guvenlik/`
- `/<dil>/kaynak-kodu/` → dilin ana sayfası
- Kök seviyedeki eski detay sayfaları (`/urun/...`, `/guvenlik/...`) → `/tr/...`
- `/` **yönlendirilmez**: yeni İngilizce ana sayfa aynı adreste 200 döner,
  böylece eski kökün dış bağlantıları Türkçe sayfaya taşınmaz.

Kurallar `scripts/legacy-redirects.cjs` içinde tanımlıdır, `redirects.conf`
oradan üretilir ve `check-v2.cjs` v1 sitemap'indeki **288 URL'nin tamamının**
ya 200 ya da var olan bir sayfaya 301 ile gittiğini doğrular.
