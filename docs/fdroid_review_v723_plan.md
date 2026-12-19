# F-Droid İnceleme Raporu (Remko @pe1mew): Yorum ve v7.2.3 Planı

## 1. Mesajın Türkçe yorumu

Remko, F-Droid'e katkı veren gönüllü bir test edici. v7.2.2'nin kaynak kodunu okumuş ve uygulamayı gerçek bir **Galaxy S9 (Android 10)** üzerinde denemiş.

**Olumlu kısım:** Reçete ve Reproducible Build sorunsuz. VirusTotal sonucu **0/66**, yani hiçbir antivirüs motoru zararlı bir şey bulmadı. Teknik altyapıda sorun yok. Bulduğu şeyler F-Droid kuralları ve kullanılabilirlikle ilgili.

### "Düzeltilmeli" (Should be fixed): kabul için bunlar beklenir

| # | Ne diyor | Kodda doğruladığım durum |
|---|---|---|
| 1 | **Otomatik güncelleme kontrolü:** Kasa açılır açılmaz uygulama `github.com` ve `release-assets.githubusercontent.com` adreslerine bağlanıp `android-latest.json` ve `.pqsig` indiriyor. Her açılışta çalışıyor, kapatma ayarı yok. Rust tarafından yapıldığı için uygulamanın kendi air-gap filtresine de takılmıyor. Bu durum "varsayılan olarak %100 çevrimdışı" iddiasıyla çelişiyor. F-Droid kullanıcıları güncellemeyi zaten F-Droid'den alıyor. **İsteği:** F-Droid derlemesinde kapatılması (ör. reçetenin verdiği bir derleme bayrağıyla) ya da isteğe bağlı ve varsayılan kapalı hâle getirilmesi. | ✅ **Doğru.** [useAutoUpdateCheck.ts](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/hooks/useAutoUpdateCheck.ts#L115-L132) Android'de kasa açıldıktan 3 sn sonra koşulsuz çalışıyor. [android_update.rs](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src-tauri/src/android_update.rs#L91-L105) isteği Rust'tan atıyor. |
| 2 | **Şartlar:** Kasa oluşturmak için "Kullanım Şartları ve Gizlilik Politikası'nı okudum, kabul ediyorum" kutusunun işaretlenmesi zorunlu. F-Droid uygulamaları açık kaynak lisansı dışında bir şartı kabul ettirmemeli. **İsteği:** Zorunlu onay kutusu olmayan bir bilgi ekranı. Ayrıca gizlilik metni "kullanıcı izni olmadan ağ bağlantısı yapılmaz" diyor, ama 1. madde bunu çürütüyor. | ✅ **Doğru.** [LockScreen.tsx](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/components/LockScreen.tsx#L357-L361) kutu işaretlenmezse kurulumu engelliyor. |
| 3 | **Dil yedeği:** Telefonu Felemenkçe (Hollandaca), uygulama **Türkçe** açılmış. **İsteği:** Sistem dili desteklenmiyorsa İngilizce'ye düşmesi. | ✅ **Doğru ve önemli.** [i18nTypes.ts](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/i18n/i18nTypes.ts#L63) varsayılan dili `'tr'` yapıyor. [LanguageContext.tsx](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/i18n/LanguageContext.tsx#L83-L90) sistem dilini hiç okumuyor (dosya başındaki yorum aksini söylese de). Yani bir Alman ya da Japon kullanıcı da ilk açılışta Türkçe görüyor. |
| 4 | **Ekle/Düzenle formu kaymıyor:** S9'da (1080×2220) "Update Vault Item" formu donmuş, yukarı-aşağı kaydırılamamış. Alttaki Kaydet düğmesi çalışmış, ama kayıttan sonra kasa listesi de donmuş ve Geri tuşu işe yaramamış. | ⚠️ **Cihazda doğrulanmalı.** En güçlü şüpheli: form kabı [VaultFormModal.tsx](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/components/VaultFormModal.tsx#L463) yüksekliği yalnızca `100dvh` ile sınırlıyor ve yedeği yok. Eski bir WebView `dvh` birimini tanımazsa form ekranı aşar, iç kaydırma hiç oluşmaz. İkinci şüpheli: [Modal.tsx](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src/components/ui/Modal.tsx#L99-L116) `body` üzerindeki `overflow:hidden` kilidi iç içe modallarda yanlış geri yüklenirse liste de kilitli kalır. |
| 5 | **Geri tuşu ve Son Uygulamalar:** Formdayken Android Geri tuşu tüm uygulamayı arka plana atıyor, sonra uygulama Son Uygulamalar listesinde görünmüyor. Uygulama çekmecesinden yeniden açmak zorunda kalmış. Sebebin `LauncherActivity` üzerindeki `excludeFromRecents="true"` olduğunu düşünüyor: görevin kök aktivitesi bu, o yüzden Android görevin tamamını gizliyor. | ✅ **İki hata da doğru.** [AndroidManifest.xml](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src-tauri/gen/android/app/src/main/AndroidManifest.xml#L83-L89) kök aktivitede `excludeFromRecents="true"` var. [MainActivity.kt](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src-tauri/gen/android/app/src/main/java/com/kalderashield/desktop/MainActivity.kt#L96-L117) Geri tuşunu her zaman `moveTaskToBack(true)` yapıyor; önce açık formu ya da detay ekranını kapatmayı denemiyor. |

### "Küçük noktalar" (Smaller points)

| # | Ne diyor | Durum |
|---|---|---|
| 6 | **Açıklama:** Ağ kullanan özellikler listelensin (güncelleme kontrolü kalacaksa o, WebDAV/Nextcloud/S3 senkron, HIBP sızıntı kontrolü, LAN senkron). | [full_description.txt](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/fastlane/metadata/android/en-US/full_description.txt) bunları açıkça listelemiyor. |
| 7 | **Değişiklik notu:** `changelogs/7020000.txt` dosya adı Tauri'nin ürettiği versionCode (`7002000`) ile uyuşmuyor, bu yüzden F-Droid notu göstermez. `7002002.txt` gibi her sürüm için bir dosya gerekli. | ✅ Doğru. Dosya adı yanlış formülle verilmiş. |
| 8 | **Kategori:** `Password & 2FA` kategorisi `Security`'den daha uygun (yerine ya da yanına). | Sadece reçetede bir satır. |
| 9 | **Port 49155:** Android'de uygulama açılışta `127.0.0.1:49155` dinliyor (tarayıcı eklentisi köprüsü). Jetonla korunuyor, ama Android'de eklenti yok. Sadece masaüstünde mi açılmalı? | ✅ Doğru. [lib.rs](file:///c:/Users/hrn21/OneDrive/Desktop/aegisvaultv7/src-tauri/src/lib.rs#L1356-L1364) sunucuyu platform ayırt etmeden başlatıyor. |
| 10a | **Soru:** `com.kalderashield.desktop` Android uygulama kimliğinden memnun musun? Kabulden sonra değiştirilemez. | Karar sizin (aşağıya bakın). |
| 10b | **Soru:** ABI başına ayrı APK olabilir mi? Universal APK 37 MB, sen GitHub'da zaten ABI başına APK yayınlıyorsun. | Karar sizin (aşağıya bakın). |

### Bilgi notu ve kapanış
- **Bilgi:** Android WebView, Google'ın otomatik doldurma servisine (`content-autofill.googleapis.com`) bağlanmış. Bir şifre yöneticisi için sistem otomatik doldurmasını kendi kasa alanlarından uzak tutmanı isteyebilirsin, diyor.
- **Kapanış:** Donmalar yüzünden TOTP'ye, biyometrik kilit açmaya, Autofill servisine ve senkrona geçememiş. Düzeltmeden sonra memnuniyetle **yeniden test edeceğini** söylüyor.

> [!NOTE]
> Bu ret değil. Ciddi ve iyi niyetli bir inceleme: test edici sorunları tek tek kaynak koduna kadar takip etmiş, yeniden test etmeyi de teklif ediyor. 1–5 düzeltilirse kabul yolu açık.

---

## 2. Önerilen v7.2.3 planı

### Aşama A: F-Droid zorunlu düzeltmeleri

**A1. Güncelleme kontrolünü varsayılan kapalı yap ve F-Droid'de tamamen kaldır (madde 1)**
- Derleme bayrağı `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` olduğunda:
  - Arayüz tarafı Android güncelleme kontrolünü hiç başlatmaz.
  - Rust tarafı (`fetch_android_update_manifest`) derleme zamanında devre dışı kalır, yani istek atılamaz.
- F-Droid reçetesine bu bayrak eklenir.
- GitHub ve Huawei APK'larında da kontrol **isteğe bağlı ve varsayılan kapalı** olur: Ayarlar'da bir anahtar eklenir. Masaüstü güncelleyicisi değişmez.

**A2. Zorunlu onay kutusunu kaldır (madde 2)**
- Onay kutusu ve "kabul etmelisiniz" hatası kaldırılır.
- Yerine kısa bir bilgi satırı gelir: "Devam ederek … okuyabilirsiniz" ve şartlara/gizliliğe bağlantılar. Kurulumu engelleyen bir şey kalmaz.
- Gizlilik metni hangi isteğe bağlı özelliğin ağa çıktığını dürüstçe söyleyecek şekilde düzeltilir. 12 dilde yapılır.

**A3. Sistem diline göre başla, desteklenmiyorsa İngilizce (madde 3)**
- Kullanıcı daha önce dil seçmemişse `navigator.languages` okunur ve desteklenen ilk dil seçilir.
- Hiçbiri yoksa **İngilizce** açılır. Türkçe telefonlar yine Türkçe görür.
- Daha önce dil seçmiş kullanıcılar etkilenmez.

**A4. Form ve liste donmasını düzelt (madde 4)**
- Önce Android emülatöründe S9 boyutlarıyla (1080×2220) ve eski bir WebView ile sorunu yeniden üretirim.
- Muhtemel düzeltme:
  - `dvh` kullanan her yere `vh` yedeği eklenir.
  - Modal'ın `body` kaydırma kilidi, iç içe modallarda doğru geri yüklenecek şekilde sayaçlı yapılır.
  - Kayıttan sonra kilit kesin olarak kaldırılır.
- Bu senaryo için bir test eklenir.

**A5. Geri tuşu ve Son Uygulamalar (madde 5)**
- `LauncherActivity` üzerinden `excludeFromRecents` kaldırılır. `noHistory` kalır, aktivite yine görünmez olur.
- Geri tuşu önce web tarafına sorar ve şu sırayla davranır: açık form/modal varsa kapatır, detay ekranındaysa listeye döner. Uygulamayı arka plana yalnızca ana ekrandayken atar.

### Aşama B: Küçük noktalar
- **B1.** Uygulama Android'deyken `127.0.0.1:49155` sunucusu hiç başlatılmaz (madde 9).
- **B2.** WebView'in Google otomatik doldurma servisine gitmesi engellenir (bilgi notu). Bu ayrıca kasa alanlarının Google'a gönderilme riskini de kapatır.
- **B3.** `changelogs/7002002.txt` ve `7002003.txt` dosyaları en-US ve tr-TR olarak eklenir, yanlış adlı `7020000.txt` düzeltilir (madde 7).
- **B4.** Açıklamaya "Ağ kullanan isteğe bağlı özellikler" bölümü eklenir (madde 6).
- **B5.** Reçeteye `Password & 2FA` kategorisi eklenir (madde 8).

### Aşama C: Sürüm, test ve F-Droid
1. Tüm birim testleri, typecheck, lint, Rust testleri ve clippy çalıştırılır. Test sayısı değişirse web sitesi v1 ve v2 güncellenir.
2. `v7.2.3` sürüm numarası verilir, PR açılır, birleşince tag atılır.
3. F-Droid reçetesi `7.2.3 / 7002003` için güncellenir; yeni derleme bayrağı ve kategori eklenir.
4. Remko'ya her maddeyi tek tek yanıtlayan İngilizce bir mesaj hazırlanır.

---

## 3. Sizin vermeniz gereken iki karar

**Karar 1: Uygulama kimliği `com.kalderashield.desktop` (madde 10a)**

**Önerim: Olduğu gibi kalsın.** İsmin içinde "desktop" olması biraz tuhaf, ama:
- Aynı kimlik Huawei AppGallery'de inceleme aşamasında ve GitHub APK'larını kuran kullanıcıların telefonunda zaten var.
- Değiştirirsek mevcut kullanıcılar güncelleme alamaz. Uygulamayı silip baştan kurmaları ve kasayı yedekten geri yüklemeleri gerekir.
- Android'de kimlik kullanıcıya görünmez.

**Karar 2: ABI başına APK (madde 10b)**

**Önerim: Şimdilik universal APK kalsın**, Remko'ya ileride değerlendireceğimizi yazalım. ABI başına APK için her mimariye ayrı bir versionCode şeması gerekir (ör. `70020031`, `70020032`…). Bu Play Store, Huawei ve GitHub'daki numaralandırmayı da değiştirir ve Reproducible Build'i 4 ayrı derlemeye böler. Faydası (APK başına ~28 MB yerine ~7 MB) gerçek, ama riskli bir değişiklik. v7.2.3'ün amacı kabulü hızlandırmak.

> [!IMPORTANT]
> Planı onaylarsanız A → B → C sırasıyla uygulamaya başlarım. Karar 1 ve 2'de önerimden farklı bir şey isterseniz şimdi söyleyin.

---

## 4. Uygulama durumu (v7.2.3)

Bu bölüm, planın çalışma ağacında uygulanmasından sonra eklendi. Hiçbir değişiklik henüz commit edilmedi.

### 4.1 Tamamlanan maddeler

| Madde | Durum | Uygulama |
|---|---|---|
| A1 | ✅ Repo tarafı tamam | Android kontrolü isteğe bağlı, varsayılan kapalı (`useAndroidUpdatePreference` + Ayarlar'daki anahtar). `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` derlemede arayüz yolu kapanır ve Rust komutu ağa çıkmadan hata döner. Masaüstü güncelleyicisi değişmedi. |
| A2 | ✅ | Zorunlu onay kutusu kaldırıldı; şartlar/gizlilik bağlantıları bilgi satırında kaldı. `lock.terms.modal.privacyP1` 12 dilde, ağ kullanan isteğe bağlı özellikleri listeleyecek şekilde düzeltildi. |
| A3 | ✅ | `navigator.languages` → desteklenen ilk dil, yoksa İngilizce. Kullanıcı seçimi dışında dil kaydedilmiyor. |
| A4 | ✅ Kod + test, ⚠️ cihaz doğrulaması yok | `dvh` için `vh` yedekleri (`VaultFormModal`, `CommandPalette`) ve `Modal`'da sayaçlı gövde kaydırma kilidi. İç içe modal testi eklendi. S9/Android 10 WebView'inde yeniden üretilemedi. |
| A5 | ✅ Kod, ⚠️ cihaz doğrulaması yok | `LauncherActivity`'den `excludeFromRecents` kaldırıldı (`noHistory` kaldı). Geri tuşu web tarafına soruyor: form → modal → paylaşım → komut paleti → yan menü → detay; hiçbiri yoksa görev arka plana atılıyor. |
| B1 | ✅ | TCP köprüsü yalnızca masaüstünde başlatılıyor (`#[cfg(not(mobile))]`). |
| B2 | ✅ İyi niyetle düzeltildi, ⚠️ cihaz doğrulaması | WebView `saveFormData`/`savePassword` kapatıldı; `importantForAutofill=NO_EXCLUDE_DESCENDANTS` korundu. `content-autofill.googleapis.com` bağlantısının kesildiği cihazda doğrulanmalı. |
| B3 | ✅ | `7020000.txt` → `7002000.txt`; `7002002.txt` ve `7002003.txt` en-US/tr-TR eklendi. |
| B4 | ✅ | en-US ve tr-TR açıklamalarına ağ kullanan isteğe bağlı özellikler bölümü eklendi. |
| C1 | ✅ | Aşağıdaki doğrulama tablosuna bakın. |
| C2 | ⚠️ Kısmi | Sürüm `7.2.3.0` / `versionName=7.2.3` / `versionCode=7002003` yapıldı ve `CHANGELOG.md` güncellendi. PR ve tag atılmadı. |

### 4.2 Şimdilik yapılamayanlar ve gerekçeleri

| Madde | Neden | Kim yapacak |
|---|---|---|
| A1 reçete bayrağı, B5 kategori | F-Droid reçetesi `fdroiddata` deposunda; uygulama reposunda değil. Reçeteye `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` ortam değişkeni ve `Categories: Security, Password & 2FA` satırı eklenmeli. | F-Droid merge request |
| A4, A5, B2 cihaz doğrulaması | Gerçek Galaxy S9 / Android 10 WebView'i bu ortamda yok; emülatör de kurulu değil. | Remko'nun yeniden testi veya cihazda smoke test |
| Android Kotlin / mobil Rust derlemesi | Bu makinede Android SDK/NDK ve `aarch64-linux-android` Rust hedefi kurulu değil. Kotlin değişiklikleri (`MainActivity.kt`) tam Android derlemesiyle doğrulanmadı. | Android derleme hattı |
| ABI başına APK (10b) | Universal APK korundu. Ayrım; versionCode şemasını, Huawei incelemesini ve Reproducible Build'i 4 parçaya bölmeyi etkiler. Play için doğru yol zaten AAB. | Sonraki sürümde değerlendirilecek |
| Uygulama kimliği (10a) | `com.kalderashield.desktop` korundu: Huawei incelemesi ve mevcut kullanıcıların güncelleme yolu bozulmasın. | Karar verildi |

### 4.3 Doğrulama sonuçları

| Kontrol | Sonuç |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run test:unit` | ✅ 281 dosya, 2639 test |
| `npm run test:coverage` | ✅ satır kapsamı %90 (eşik %90) |
| `npm run lint` | ✅ 0 hata (52 mevcut uyarı) |
| `npm run i18n:audit` | ✅ 12 dil, %100 anahtar eşitliği (1341 anahtar) |
| `cargo fmt --check` | ✅ |
| `cargo check` | ✅ |
| `cargo clippy --all-targets` | ✅ |
| `cargo test` | ✅ 118 test, 2 ağ testi atlandı |
| `npm run build` | ✅ |
| `security:android-autofill-boundary` | ✅ 35 kontrol |

Not: Dil algılama davranışı nedeniyle testlerde `navigator.language` varsayılanı `src/test/setup.ts` içinde `tr-TR` olarak sabitlendi; dil algılama testleri bunu kendileri geçersiz kılıyor.

### 4.4 Remko'ya yanıt taslağı (EN)

> Hi Remko, thanks for the detailed review. Here is what we changed in v7.2.3, and what we deliberately deferred.
>
> 1. **Update check:** it is now opt-in and off by default on Android. The F-Droid build sets `KALDERASHIELD_DISABLE_UPDATE_CHECK=1`, which removes the UI path and makes the Rust command refuse to make a request, so the F-Droid build does not contact GitHub. Desktop keeps its own updater.
> 2. **Terms:** the required tick is gone. The terms and privacy policy stay readable from an information line and from Settings. The privacy text now lists the optional network features instead of claiming no network calls ever happen.
> 3. **Language:** first launch follows the system language and falls back to English. An explicit choice is remembered; a detected language is not.
> 4. **Form freeze:** we added `vh` fallbacks where `dvh` was used and replaced the body-scroll lock with a counted one shared by nested modals. We could not reproduce your exact S9/Android 10 WebView here, so a retest would be very welcome.
> 5. **Back/Recents:** `excludeFromRecents` was removed from `LauncherActivity` (`noHistory` stays). Back now closes the open form/modal/detail or the drawer first, and only backgrounds the app from the main screen.
> 6. **Description:** the optional network features are now listed (update check, WebDAV/Nextcloud/S3 sync, HIBP breach check, LAN/QR sync, desktop extension bridge).
> 7. **Changelog:** the files now match Tauri's versionCodes: `7002000.txt` (renamed from `7020000.txt`), plus `7002002.txt` and `7002003.txt`.
> 8. **Category:** agreed. `Password & 2FA` will be added alongside `Security` in the F-Droid metadata.
> 9. **Port 49155:** the browser-extension bridge is now started on desktop only.
> 10a. **Application ID:** we are keeping `com.kalderashield.desktop`. It is already installed on users' devices and is in review at Huawei; changing it would force everyone to reinstall and restore from backup.
> 10b. **Per-ABI APKs:** not in this release. It requires a per-ABI versionCode scheme, splits the reproducible build into four, and would disturb the current Huawei review and numbering. For Play we would use an AAB anyway. We will evaluate it later.
> Autofill: WebView form/password saving is disabled and system autofill is excluded from our WebView. If you can, please confirm that `content-autofill.googleapis.com` is no longer contacted on your device.
>
> The app-side changes are in this release; the F-Droid recipe changes (build flag and category) go in the `fdroiddata` merge request. Happy to hear if anything still fails on your S9.
