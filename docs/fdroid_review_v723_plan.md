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

Bu bölüm, PR #320 (`9ff4f56a7c7b1c4d8831309c2b04092899ffa21c`) birleştirilip `v7.2.3` GitHub Release yayınlandıktan ve F-Droid reçetesi **Yol A** (Reproducible Build korunarak) ile güncellendikten sonra son hâline getirildi.

### 4.1 Tamamlanan maddeler

| Madde | Durum | Uygulama |
|---|---|---|
| A1 | ✅ | Android güncelleme kontrolü isteğe bağlı ve varsayılan kapalı (`useAndroidUpdatePreference` + Ayarlar anahtarı); ilk açılışta ağ isteği yok. `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` derleme bayrağı Vite ve Rust (`android_update.rs`) tarafında hazır, ancak F-Droid reçetesinde (**Yol A**) GitHub `v7.2.3` APK'sıyla %100 Reproducible Build'i (`Binaries` + `AllowedAPKSigningKeys`) korumak için bilinçli olarak ayarlanmadı. Masaüstü güncelleyicisi değişmedi. |
| A2 | ✅ | Zorunlu onay kutusu kaldırıldı; şartlar/gizlilik bağlantıları bilgi satırında kaldı. `lock.terms.modal.privacyP1` 12 dilde, ağ kullanan isteğe bağlı özellikleri listeleyecek şekilde düzeltildi. |
| A3 | ✅ | `navigator.languages` → desteklenen ilk dil, yoksa İngilizce. Kullanıcı seçimi dışında dil kaydedilmiyor. |
| A4 | ✅ Kod + test, ⚠️ cihaz doğrulaması yok | `dvh` için `vh` yedekleri (`VaultFormModal`, `CommandPalette`) ve `Modal`'da sayaçlı gövde kaydırma kilidi. İç içe modal testi eklendi. S9/Android 10 WebView'inde yeniden üretilemedi. |
| A5 | ✅ Kod, ⚠️ cihaz doğrulaması yok | `LauncherActivity`'den `excludeFromRecents` kaldırıldı (`noHistory` kaldı). Geri tuşu web tarafına soruyor: form → modal → paylaşım → komut paleti → yan menü → detay; hiçbiri yoksa görev arka plana atılıyor. |
| B1 | ✅ | TCP köprüsü yalnızca masaüstünde başlatılıyor (`#[cfg(not(mobile))]`). |
| B2 | ✅ İyi niyetle düzeltildi, ⚠️ cihaz doğrulaması | WebView `saveFormData`/`savePassword` kapatıldı; `importantForAutofill=NO_EXCLUDE_DESCENDANTS` korundu. `content-autofill.googleapis.com` bağlantısının kesildiği cihazda doğrulanmalı. |
| B3 | ✅ | `7020000.txt` → `7002000.txt`; `7002002.txt` ve `7002003.txt` en-US/tr-TR eklendi. |
| B4 | ✅ | en-US ve tr-TR açıklamalarına ağ kullanan isteğe bağlı özellikler bölümü eklendi. |
| C1 | ✅ | Aşağıdaki doğrulama tablosuna bakın. |
| C2 | ✅ | Sürüm `7.2.3.0` / `versionName=7.2.3` / `versionCode=7002003` yapıldı, `CHANGELOG.md` güncellendi, PR #320 (`9ff4f56a`) birleştirildi ve `v7.2.3` etiketi/yayını GitHub Releases'ta yayınlandı. |

### 4.2 Şimdilik yapılamayanlar ve gerekçeleri

| Madde | Neden | Kim yapacak |
|---|---|---|
| A1 reçete bayrağı, B5 kategori | **Yol A** yerel reçetede (`release-local/fdroid/com.kalderashield.desktop.yml`) tamamlandı: eski `7.2.2` bloğu silinerek tek `7.2.3` (`7002003`) `Builds:` bloğu bırakıldı, `Categories:` altına `Password & 2FA` eklendi (`Security` ile birlikte), %100 Reproducible Build için `Binaries:` + `AllowedAPKSigningKeys:` korundu (`KALDERASHIELD_DISABLE_UPDATE_CHECK` ayarlanmadı). Dosya GitLab MR `!62767` üzerinde **Replace** ile yüklenecek. | Kullanıcı (GitLab MR `!62767` Replace) |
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

> Hi @pe1mew, thanks a lot for the thorough review and testing on your S9! I've released `v7.2.3` (`9ff4f56a7c7b1c4d8831309c2b04092899ffa21c`) and updated this MR with all fixes:
>
> 1. **Automatic update check:** Now **opt-in and off by default** on Android, so first unlock makes **zero** network requests. We left `KALDERASHIELD_DISABLE_UPDATE_CHECK` out of the F-Droid recipe specifically to keep this build **100% bit-for-bit reproducible** against the GitHub `v7.2.3` APK (`Binaries` + `AllowedAPKSigningKeys`). If F-Droid prefers compiling it out completely anyway, the `KALDERASHIELD_DISABLE_UPDATE_CHECK=1` build flag is already implemented in both Vite and Rust (`android_update.rs`) and can be enabled anytime.
> 2. **Terms:** Removed the mandatory checkbox; setup now shows a non-blocking info notice with links to the Terms and Privacy Policy. Updated `privacyP1` across all 12 locales to honestly list optional network features.
> 3. **Language fallback:** First launch now follows `navigator.languages` and falls back to **English** instead of Turkish. Only explicit user choices are persisted.
> 4. **Form freeze:** Added `vh` fallbacks for `dvh` (`VaultFormModal`, `CommandPalette`) and switched `Modal` to a reference-counted body scroll lock so nested dialogs can't leave the list locked.
> 5. **Back and Recents:** Removed `excludeFromRecents` from `LauncherActivity` (kept `noHistory`). Android Back now notifies the web layer first (closing the active form/modal/detail/drawer) and only calls `moveTaskToBack(true)` at the root view.
> 6. **Description:** Listed optional network features (opt-in update check, WebDAV/Nextcloud/S3 sync, HIBP k-anonymity check, LAN/QR sync) in `full_description.txt` (`en-US` and `tr-TR`).
> 7. **Changelogs:** Renamed `7020000.txt` to `7002000.txt` and added `7002002.txt` and `7002003.txt` matching Tauri's `versionCode`.
> 8. **Category:** Added `Password & 2FA` alongside `Security`.
> 9. **Port 49155:** The browser-extension TCP bridge is now desktop-only (`#[cfg(not(mobile))]`).
> 10. **Questions:**
>     - **Application ID:** Keeping `com.kalderashield.desktop` so existing GitHub/Huawei AppGallery installs and updates stay compatible.
>     - **Per-ABI APKs:** Keeping the universal APK for now to preserve the single `versionCode` and reproducible build setup; happy to revisit per-ABI splits after inclusion.
> - **WebView autofill:** Disabled `saveFormData` / `savePassword` in addition to `IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS`.
>
> Also removed the old `7.2.2` build block so the MR only builds `7.2.3`. Would really appreciate a re-test on your Galaxy S9 whenever you have time!
