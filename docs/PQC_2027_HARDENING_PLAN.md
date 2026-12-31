# KalderaShield — 2027 Post-Kuantum (PQC) Teknik Sertleştirme Planı

- **Tarih:** 2026-12-31
- **Kaynak Bildiri:** 2026-12-30 NSA / CISA / NIST / ODNI / ONCD — *USG Follow-Up Joint Statement on Post-Quantum Cryptography*
- **Hedef Sürümler:** `v7.2.6+` / `v7.3.x` (2027–2028)
- **Durum:** Planlandı (acil güvenlik açığı yok; proaktif sertleştirme yol haritası)

Bu belge, **30 Aralık 2026 tarihli NSA / CISA / NIST / ODNI / ONCD ortak bildirisi** sonrasında KalderaShield'ın ileriki sürümlerinde sırayla uygulanabilecek teknik iyileştirmelerin doğrudan kod tabanına dayalı yol haritasıdır.

---

## 1. Özet ve Bağlam

### Bildirinin Öne Çıkan Takvimi
| Risk Sınıfı | Algoritmalar | Hedef Tarih |
|---|---|---|
| Acil risk (hemen kaldırılmalı) | Klasik `DSA`, eski IKE DH grupları (`22, 23, 24`), `EC Pairing` | Derhal |
| Hızlandırılmış geçiş | **384-bit altı eliptik eğriler:** `ECDH P-256`, `ECDSA P-256` (`ES256`), `Ed25519`, `X25519` | **31 Aralık 2027** sonrası yeni kullanım yasak |
| Ara köprü | `RSA`, `P-384`, `P-521` | **31 Aralık 2028** kullanımdan kaldırma · **31 Aralık 2032** yasak |
| Hedef standartlar | `ML-KEM` (FIPS 203), `ML-DSA` (FIPS 204), `SLH-DSA` (FIPS 205) · CNSA 2.0 (`ML-KEM-1024`, `ML-DSA-87`) | Hemen / kademeli |
| Etkilenmeyenler | `AES-256-GCM`, `ChaCha20-Poly1305`, `Argon2id`, `HKDF-SHA256` | Değişiklik gerekmez |

### KalderaShield'da Halihazırda Güçlü Olan Katmanlar
- **Acil riskli algoritmalar (`DSA`, `DH 22–24`, `EC Pairing`):** Kod tabanında hiçbiri yok.
- **Yerel kasa ve 250 MB dosya ekleri:** `Argon2id (64 MiB, 4 iter)` + `HKDF-SHA256` + `AES-256-GCM` / `ChaCha20-Poly1305` (simetrik, etkilenmiyor).
- **Sürüm ve güncelleme doğrulama:** [pq-release-pubkey.txt](../src-tauri/pq-release-pubkey.txt) dosyasında pinned 1.952 bayt **`ML-DSA-65`** (fail-closed) + Tauri `Ed25519` (Minisign) hibrit doğrulama aktif.
- **Ağ taşıma katmanı:** [pq_tls.rs](../src-tauri/src/pq_tls.rs) içinde **`X25519MLKEM768`** (`0x11EC`) ve **`secp256r1MLKEM768`** (`0x11EB`) zaten öncelikli.

---

## 2. Uygulama Akışı

```mermaid
flowchart LR
  F1["Faz 1 (v7.2.6): TLS Sertleştirme<br/>P-384 Fallback + StrictPqOnly"] --> F2["Faz 2 (v7.2.6/v7.3.0): WebAuthn ES384<br/>COSE -35 / P-384 Ara Köprü"]
  F2 --> F3["Faz 3 (2027-2028): Ekosistem Geçişi<br/>PQ-Passkey (ML-DSA) &amp; ML-DSA-87"]
```

---

## 3. Faz 1 (`v7.2.6` — Yüksek Öncelik, Düşük Risk): TLS Sertleştirme ve Katı PQ Modu

**Hedef dosyalar:**
- [pq_tls.rs](../src-tauri/src/pq_tls.rs)
- [sync_http.rs](../src-tauri/src/sync_http.rs)
- [hibp.rs](../src-tauri/src/hibp.rs)
- [android_update.rs](../src-tauri/src/android_update.rs)
- [pq_sig.rs](../src-tauri/src/pq_sig.rs)

### 1A. `PqTlsPolicy` Politikası ve Klasik Fallback'te `SECP384R1` Önceliği
[pq_tls.rs](../src-tauri/src/pq_tls.rs) içine iki modlu açık bir politika eklenir:

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum PqTlsPolicy {
    /// Varsayılan: X25519MLKEM768 -> secp256r1MLKEM768 -> klasik fallback.
    /// Eski self-hosted WebDAV/Nextcloud sunucularıyla uyumluluğu korur.
    #[default]
    HybridPreferred,
    /// İsteğe bağlı sertleştirilmiş mod: yalnızca TLS 1.3 ve yalnızca PQ hibrit gruplar.
    /// Klasik ECDHE fallback tamamen kapalıdır (fail-closed).
    StrictPqOnly,
}
```

- **`HybridPreferred` (Varsayılan):**
  - PQ grupları her zaman önde: `X25519MLKEM768` → `secp256r1MLKEM768`.
  - Klasik yedek listesinde `SECP384R1` (P-384) öne alınır; eski sunucular için `X25519` / `SECP256R1` en sona bırakılır.
  - **Kritik dikkat notu:** [pq_tls.rs](../src-tauri/src/pq_tls.rs) yorumunda belirtildiği üzere `rustls` 0.23.49+'un `PostQuantumAndClassical` seçicisi ilk klasik grubu piggyback `hybrid_component()` olarak yeniden kullanır. `SECP384R1` öne alınırsa ek bir anahtar değişim paylaşımı üretileceğinden `client_hello_advertises_x25519_mlkem768_and_x25519_key_shares` testi ve el sıkışma boyutu (MTU/fragmentation) mutlaka yeniden doğrulanmalıdır.
- **`StrictPqOnly` (Ayarlar'da opsiyonel toggle, varsayılan kapalı):**
  - `with_protocol_versions(&[&rustls::version::TLS13])`
  - `kx_groups`: yalnızca `[X25519MLKEM768, SECP256R1MLKEM768]` (ve eklenirse `SECP384R1MLKEM1024`).
  - PQ desteklemeyen sunucularla bağlantıyı reddederek *"downgrade"* riskini sıfırlar.
  - Eski self-hosted WebDAV / NAS kullanıcılarını bozmamak için varsayılan **`false`** kalır.

### 1B. İsteğe Bağlı `SecP384r1MLKEM1024` (CNSA 2.0 / FIPS 203 Seviye 5)
- `src-tauri/Cargo.toml` içindeki `ml-kem = "0.3"` crate'i zaten `MlKem1024` desteğini barındırır:
  - `EncapsulationKey1024`: **1.568 bayt**
  - `Ciphertext<MlKem1024>`: **1.568 bayt**
  - `ring::kx_group::SECP384R1` paylaşımı: **97 bayt** (sıkıştırılmamış P-384 noktası)
- IANA/IETF grup kodu kesinleşip `rustls` `NamedGroup` listesine girdiğinde `HybridKx` yapısına üçüncü bir `static` giriş olarak eklenir.

### Doğrulama (Faz 1)
```bash
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
```
Eklenecek yeni testler:
1. `strict_pq_policy_disables_tls12_and_classical_kx_groups`
2. `strict_pq_client_hello_omits_standalone_classical_key_share`
3. `hybrid_preferred_retains_p384_fallback_order`

---

## 4. Faz 2 (`v7.2.6` / `v7.3.0` — 2027 Ara Köprüsü): Passkey / WebAuthn `ES384` (P-384) Desteği

31 Aralık 2027 tarihi `<384-bit` eliptik eğrileri (`P-256` / `ES256`) hedef aldığından ve büyük web siteleri henüz `ML-DSA` Passkey kabul etmediğinden, **site desteklediğinde otomatik `ES384` (P-384, COSE `-35`)** üretmek en temiz geriye dönük uyumlu köprüdür.

### Dosya Bazlı Değişiklik Listesi

| Dosya | Yapılacak Değişiklik |
|---|---|
| [passkey.ts](../src/lib/passkey.ts) | `PasskeyAlgorithm = 'ES256' \| 'ES384' \| 'EdDSA' \| 'RS256'` ve `COSE_ALG_ES384 = -35` sabit/eşleme desteğini ekle. |
| [passkeyCbor.ts](../src/lib/passkeyCbor.ts) | `encodeCoseP384PublicKey(x: Uint8Array, y: Uint8Array)` fonksiyonunu ekle (`1: 2` EC2, `3: -35` ES384, `-1: 2` P-384, `-2: x` 48B, `-3: y` 48B). Mevcut `rawEcdsaToDer(rawSignature, 48)` fonksiyonu P-384 için **kısa-form ASN.1 DER sınırında** (`maks. 102 < 128`) doğrudan çalışır. *(İleride P-521 eklenirse 2-bayt uzunluk kodu `0x81` gerekir.)* |
| [passkeyProvider.ts](../src/lib/passkeyProvider.ts) | 1. `createSoftwarePasskey` içinde `pubKeyCredAlgs` dizisini kontrol et: site `-35` (`ES384`) içeriyorsa `ECDSA P-384` anahtar çifti üret; aksi hâlde kesintisiz `ES256` (`-7`) üret.<br/>2. `padToLength(bytes, 32 \| 48)` yardımcısı ile 48-bayt `x/y` hizalaması yap.<br/>3. Assertion imzalama fonksiyonunda `privateJwk.crv` alanına göre dinamik seçim yap (`'P-384'` → `hash: 'SHA-384'` ve `rawEcdsaToDer(sig, 48)`; `'P-256'` → `hash: 'SHA-256'` ve `rawEcdsaToDer(sig, 32)`). Mevcut tüm P-256 passkey'ler %100 uyumlu kalır. |
| [passkeyAssertion.ts](../src/lib/passkeyAssertion.ts) | Doğrulama dalına `ES384` ekle: `importKey` için `{ name: 'ECDSA', namedCurve: 'P-384' }`, `verify` için `{ name: 'ECDSA', hash: 'SHA-384' }`, `derEcdsaToRaw(signature, 48)`. |
| [PasskeyManager.tsx](../src/components/PasskeyManager.tsx) & `src/i18n/locales/*.ts` | `ALGORITHM_OPTIONS` listesine `'ES384'` ekle; 12 dil dosyasındaki rozet/açıklama metinlerini `npm run i18n:audit` yeşil kalacak şekilde güncelle. |

### Doğrulama (Faz 2)
```bash
npx vitest run src/lib/passkey.test.ts src/lib/passkeyAssertion.test.ts src/lib/passkeyCbor.test.ts src/lib/passkeyProvider.test.ts
npm run test:fuzz
npm run i18n:audit
npm run typecheck
npm run test:coverage   # Global >= %90 satır kapsamı korunmalı
```
Canlı tarayıcı testi: `webauthn.io`, GitHub ve Google üzerinde hem `ES384` destekleyen hem yalnızca `ES256` isteyen akışları doğrula.

---

## 5. Faz 3 (2027–2028 — Ekosistem & CNSA 2.0 Yol Haritası)

1. **W3C WebAuthn Post-Kuantum Passkey (`ML-DSA-65` / `ML-DSA-44`):**
   - Tarayıcılar (Chromium / Firefox) ve W3C WebAuthn spesifikasyonu COSE kod noktalarını kesinleştirdiğinde `passkeyProvider.ts` ve `passkeyCbor.ts` katmanına eklenir.
   - `ES384` için kurulan dinamik algoritma seçici mimarisi bu geçişi tek bir yeni dal ekleyecek kadar basitleştirir.
2. **Sürüm İmzalama — Opsiyonel `ML-DSA-87` (CNSA 2.0) Rotasyonu:**
   - [pq_sig.rs](../src-tauri/src/pq_sig.rs) ve `src-tauri/pq-sig` üzerinde **çift anahtar geçiş penceresi** kullanılmalıdır:
     - **Sürüm N (Geçiş):** Uygulama hem eski `ML-DSA-65` hem yeni `ML-DSA-87` anahtarını kabul eder; CI her iki imzayı da üretir.
     - **Sürüm N+1 (Tamamlanma):** `ML-DSA-87` zorunlu (fail-closed) hâle gelir.
3. **CI / Sigstore `cosign` ve `UPDATE_SSH_KEY`:**
   - Sigstore ekosistemi PQC imzalara (ML-DSA) geçtiğinde [release-desktop.yml](../.github/workflows/release-desktop.yml) içindeki `cosign` sürümü yükseltilir.
   - Dağıtım sunucusuna ait `id_ed25519` SSH anahtarı yalnızca sunucu güncelleme aktarımında kullanılır; kullanıcı kasası/güncelleme güvenliğini etkilemez, ancak OpenSSH PQC anahtar tipleri standartlaştığında periyodik rotasyonla güncellenebilir.

---

## 6. Dikkat Edilecek Tuzaklar (Pitfalls)

- **Eski WebDAV sunucularını kırma riski:** `StrictPqOnly` asla varsayılan açılmamalıdır; pek çok kişisel NAS/Nextcloud kurulumu hâlâ yalnızca klasik TLS 1.3 (`X25519`/`P-256`) sunar.
- **GitHub / bazı sitelerde Passkey reddi:** Bazı RP'ler `pubKeyCredParams` içinde `-35` listelese bile sunucu tarafında yalnızca `-7` doğrulayabilir; ilk sürümde `ES384` için güvenli bir geri dönüş veya kullanıcı ayarı (ör. *"Tercihen ES384 kullan"*) bulundurmak faydalıdır.
- **Kasa formatı geriye dönük uyumluluğu:** Mevcut P-256 passkey kayıtları kesinlikle silinmemeli veya bozulmamalıdır; her kayıt kendi `algorithm` ve JWK `crv` alanına göre çözülmelidir.
- **Test sayısı tutarlılığı:** Yeni birim testleri eklendiğinde `kalderashield-website-v2/site.config.json`, `README.md` ve `check-claims.cjs` aynı PR içinde senkronize edilmelidir.

---

## 7. Sürüm Kontrol Listesi (`v7.2.6` Uygularken)

- [ ] `src-tauri/src/pq_tls.rs`: `PqTlsPolicy` + `StrictPqOnly` desteği ve testleri
- [ ] `src/lib/passkey*.ts`: `ES384` (`COSE -35`) üretim, CBOR kodlama ve doğrulama
- [ ] `src/components/PasskeyManager.tsx` + 12 dil dosyası (`npm run i18n:audit`)
- [ ] `cargo test` + `cargo clippy -- -D warnings`
- [ ] `npm run typecheck` + `npm run test:coverage` + `npm run test:fuzz`
- [ ] `npm run test:stress:quick` + `node kalderashield-website-v2/scripts/check-claims.cjs`
- [ ] İlgili PR öncesi `SECURITY.md` ve `README.md` PQC tablosunu güncelle
