//! Automatic desktop Native Messaging Host registration for KalderaShield.
//!
//! Ensures that Chromium-family browsers (Chrome, Edge, Brave, Chromium) and
//! Mozilla Firefox can discover the installed KalderaShield desktop executable
//! immediately after installation — without requiring users to run developer
//! scripts or manually edit Windows Registry / OS manifests.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
#[cfg(not(mobile))]
use std::path::PathBuf;

pub const HOST_NAME: &str = "com.kalderashield.desktop";
pub const HOST_DESCRIPTION: &str = "KalderaShield Native Messaging Host";
pub const FIREFOX_EXTENSION_ID: &str = "kalderashield@hafgit99.com";

/// Official signed Chrome Web Store extension ID.
pub const PRIMARY_CHROME_EXTENSION_ID: &str = "oaeaklikcpdikgdeopmfibjljpdhjbfk";

/// Previously registered local Chromium extension ID retained for smooth upgrades.
pub const LEGACY_CHROME_EXTENSION_ID: &str = "bfjfdbphbmdfinjddbbegnlclanbpnch";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ChromeHostManifest {
    pub name: String,
    pub description: String,
    pub path: String,
    #[serde(rename = "type")]
    pub host_type: String,
    pub allowed_origins: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FirefoxHostManifest {
    pub name: String,
    pub description: String,
    pub path: String,
    #[serde(rename = "type")]
    pub host_type: String,
    pub allowed_extensions: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHostRegistrationReport {
    pub executable_path: String,
    pub chrome_manifest_path: String,
    pub firefox_manifest_path: String,
    pub allowed_chrome_origins: Vec<String>,
    pub registered_targets: Vec<String>,
}

/// Validates and normalizes a 32-character Chromium extension ID (`[a-p]{32}`).
/// Accepts either bare IDs or full `chrome-extension://<id>/` origins.
pub fn normalize_chrome_extension_id(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let without_scheme = trimmed
        .strip_prefix("chrome-extension://")
        .or_else(|| trimmed.strip_prefix("CHROME-EXTENSION://"))
        .unwrap_or(trimmed);
    let cleaned = without_scheme
        .trim_end_matches('/')
        .trim()
        .to_ascii_lowercase();
    if cleaned.len() == 32 && cleaned.bytes().all(|b| (b'a'..=b'p').contains(&b)) {
        Some(cleaned)
    } else {
        None
    }
}

pub fn chrome_origin_from_id(raw: &str) -> Option<String> {
    normalize_chrome_extension_id(raw).map(|id| format!("chrome-extension://{id}/"))
}

/// Returns `true` when `path` appears to live inside a Windows MSIX/Store
/// `WindowsApps` package directory. Pure path inspection keeps this safe and
/// unit-testable across all OSes without unsafe Win32 FFI.
pub fn is_msix_packaged_executable(path: &Path) -> bool {
    let raw = path.to_string_lossy().to_ascii_lowercase();
    raw.contains("\\windowsapps\\") || raw.contains("/windowsapps/")
}

/// Returns `true` when the currently running KalderaShield binary is executing
/// from an installed Windows MSIX / Microsoft Store package.
#[cfg(not(mobile))]
pub fn is_running_in_msix_package() -> bool {
    #[cfg(target_os = "windows")]
    {
        std::env::current_exe()
            .map(|p| is_msix_packaged_executable(&p))
            .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

/// Resolves the stable host executable path written into browser Native
/// Messaging manifests.
///
/// Inside a Microsoft Store MSIX package, `current_exe()` points into a
/// versioned read-only `C:\Program Files\WindowsApps\<PackageFullName>\` folder
/// whose path changes on every Store update and has restricted ACLs for
/// unpackaged browsers. Using the MSIX `AppExecutionAlias` under
/// `%LOCALAPPDATA%\Microsoft\WindowsApps\kalderashield.exe` stays stable across
/// updates and launches the packaged binary with the same package identity.
pub fn resolve_native_host_executable(exe_path: &Path, local_app_data: Option<&str>) -> String {
    if is_msix_packaged_executable(exe_path) {
        if let Some(local) = local_app_data.filter(|v| !v.trim().is_empty()) {
            let alias = Path::new(local)
                .join("Microsoft")
                .join("WindowsApps")
                .join("kalderashield.exe");
            return normalize_host_executable_path(&alias);
        }
    }
    normalize_host_executable_path(exe_path)
}

/// Resolves the directory where browser Native Messaging JSON manifests are
/// written.
///
/// Inside MSIX on Windows, writes under `%APPDATA%` / `%LOCALAPPDATA%` are
/// redirected to a per-package virtualized `LocalCache` hive that unpackaged
/// browsers (Chrome, Brave, Edge, Firefox) cannot see via the unvirtualized
/// registry path. Placing the manifest JSONs under
/// `%USERPROFILE%\.kalderashield\native-host` avoids AppData virtualization.
#[cfg(not(mobile))]
pub fn resolve_native_host_manifest_root(
    exe_path: &Path,
    app_data_dir: &Path,
    user_profile: Option<&str>,
) -> PathBuf {
    if is_msix_packaged_executable(exe_path) {
        if let Some(profile) = user_profile.filter(|v| !v.trim().is_empty()) {
            return PathBuf::from(profile)
                .join(".kalderashield")
                .join("native-host");
        }
    }
    app_data_dir.join("native-host")
}

/// Removes the Windows extended-length `\\?\` prefix that `fs::canonicalize`
/// or `current_exe` may return, since Chromium native messaging rejects it.
pub fn normalize_host_executable_path(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        raw.into_owned()
    }
}

/// Reads any previously valid `allowed_origins` from an existing manifest file
/// so user-added unpacked IDs survive automatic re-registration on startup.
pub fn read_existing_chrome_origins(manifest_path: &Path) -> Vec<String> {
    let Ok(content) = fs::read_to_string(manifest_path) else {
        return Vec::new();
    };
    let Ok(parsed) = serde_json::from_str::<ChromeHostManifest>(&content) else {
        return Vec::new();
    };
    let mut valid = Vec::new();
    for entry in parsed.allowed_origins {
        if let Some(origin) = chrome_origin_from_id(&entry) {
            if !valid.contains(&origin) {
                valid.push(origin);
            }
        }
    }
    valid
}

pub fn build_chrome_host_manifest(
    executable_path: &str,
    existing_origins: &[String],
    extra_extension_id: Option<&str>,
) -> Result<ChromeHostManifest, String> {
    let mut origins = Vec::new();
    for default_id in [PRIMARY_CHROME_EXTENSION_ID, LEGACY_CHROME_EXTENSION_ID] {
        if let Some(origin) = chrome_origin_from_id(default_id) {
            if !origins.contains(&origin) {
                origins.push(origin);
            }
        }
    }

    for entry in existing_origins {
        if let Some(origin) = chrome_origin_from_id(entry) {
            if !origins.contains(&origin) {
                origins.push(origin);
            }
        }
    }

    if let Some(extra) = extra_extension_id {
        let trimmed = extra.trim();
        if !trimmed.is_empty() {
            let origin = chrome_origin_from_id(trimmed).ok_or_else(|| {
                format!(
                    "Invalid Chrome extension ID '{trimmed}': expected a 32-character [a-p] ID."
                )
            })?;
            if !origins.contains(&origin) {
                origins.push(origin);
            }
        }
    }

    Ok(ChromeHostManifest {
        name: HOST_NAME.to_string(),
        description: HOST_DESCRIPTION.to_string(),
        path: executable_path.to_string(),
        host_type: "stdio".to_string(),
        allowed_origins: origins,
    })
}

pub fn build_firefox_host_manifest(executable_path: &str) -> FirefoxHostManifest {
    FirefoxHostManifest {
        name: HOST_NAME.to_string(),
        description: HOST_DESCRIPTION.to_string(),
        path: executable_path.to_string(),
        host_type: "stdio".to_string(),
        allowed_extensions: vec![FIREFOX_EXTENSION_ID.to_string()],
    }
}

#[cfg(not(mobile))]
fn write_manifest_json<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory {}: {e}", parent.display()))?;
    }
    let json = serde_json::to_string_pretty(value)
        .map_err(|e| format!("Failed to serialize native host manifest: {e}"))?;
    fs::write(path, format!("{json}\n"))
        .map_err(|e| format!("Failed to write {}: {e}", path.display()))
}

#[cfg(target_os = "windows")]
fn register_windows_registry_key(reg_key: &str, manifest_path: &Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let manifest_str = normalize_host_executable_path(manifest_path);

    let status = Command::new("reg.exe")
        .args([
            "add",
            reg_key,
            "/ve",
            "/t",
            "REG_SZ",
            "/d",
            &manifest_str,
            "/f",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("Failed to invoke reg.exe for {reg_key}: {e}"))?;

    if !status.status.success() {
        let stderr = String::from_utf8_lossy(&status.stderr);
        return Err(format!("reg.exe failed for {reg_key}: {}", stderr.trim()));
    }
    Ok(())
}

/// Registers the currently running KalderaShield desktop executable as a Native
/// Messaging Host for Chrome, Edge, Brave, Chromium, and Firefox.
#[cfg(not(mobile))]
pub fn register_native_messaging_hosts(
    extra_chrome_extension_id: Option<&str>,
) -> Result<NativeHostRegistrationReport, String> {
    let exe_path = std::env::current_exe()
        .map_err(|e| format!("Unable to resolve current executable path: {e}"))?;
    let local_app_data = std::env::var("LOCALAPPDATA").ok();
    let user_profile = std::env::var("USERPROFILE").ok();
    let exe_str = resolve_native_host_executable(&exe_path, local_app_data.as_deref());

    let app_data_dir = crate::native_messaging::get_app_data_dir()
        .ok_or_else(|| "Unable to resolve KalderaShield application data directory".to_string())?;
    let host_root =
        resolve_native_host_manifest_root(&exe_path, &app_data_dir, user_profile.as_deref());
    let chrome_manifest_path = host_root.join("chromium").join(format!("{HOST_NAME}.json"));
    let firefox_manifest_path = host_root.join("firefox").join(format!("{HOST_NAME}.json"));

    let existing_origins = read_existing_chrome_origins(&chrome_manifest_path);
    let chrome_manifest =
        build_chrome_host_manifest(&exe_str, &existing_origins, extra_chrome_extension_id)?;
    let firefox_manifest = build_firefox_host_manifest(&exe_str);

    write_manifest_json(&chrome_manifest_path, &chrome_manifest)?;
    write_manifest_json(&firefox_manifest_path, &firefox_manifest)?;

    let mut registered_targets = Vec::new();

    #[cfg(target_os = "windows")]
    {
        let chromium_keys = [
            format!(r"HKCU\Software\Google\Chrome\NativeMessagingHosts\{HOST_NAME}"),
            format!(r"HKCU\Software\Microsoft\Edge\NativeMessagingHosts\{HOST_NAME}"),
            format!(r"HKCU\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\{HOST_NAME}"),
            format!(r"HKCU\Software\Chromium\NativeMessagingHosts\{HOST_NAME}"),
        ];
        for key in &chromium_keys {
            if let Err(err) = register_windows_registry_key(key, &chrome_manifest_path) {
                log::warn!("native host registry update skipped for {key}: {err}");
            } else {
                registered_targets.push(key.clone());
            }
        }

        let firefox_key = format!(r"HKCU\Software\Mozilla\NativeMessagingHosts\{HOST_NAME}");
        if let Err(err) = register_windows_registry_key(&firefox_key, &firefox_manifest_path) {
            log::warn!("native host registry update skipped for {firefox_key}: {err}");
        } else {
            registered_targets.push(firefox_key);
        }

        if let Ok(appdata) = std::env::var("APPDATA") {
            let mozilla_manifest = PathBuf::from(appdata)
                .join("Mozilla")
                .join("NativeMessagingHosts")
                .join(format!("{HOST_NAME}.json"));
            if write_manifest_json(&mozilla_manifest, &firefox_manifest).is_ok() {
                registered_targets.push(mozilla_manifest.display().to_string());
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(home) = std::env::var("HOME") {
            let home_path = PathBuf::from(home);
            let chromium_dirs = [
                home_path.join(".config/google-chrome/NativeMessagingHosts"),
                home_path.join(".config/chromium/NativeMessagingHosts"),
                home_path.join(".config/BraveSoftware/Brave-Browser/NativeMessagingHosts"),
                home_path.join(".config/microsoft-edge/NativeMessagingHosts"),
            ];
            for dir in chromium_dirs {
                let target = dir.join(format!("{HOST_NAME}.json"));
                if write_manifest_json(&target, &chrome_manifest).is_ok() {
                    registered_targets.push(target.display().to_string());
                }
            }

            let firefox_target = home_path
                .join(".mozilla/native-messaging-hosts")
                .join(format!("{HOST_NAME}.json"));
            if write_manifest_json(&firefox_target, &firefox_manifest).is_ok() {
                registered_targets.push(firefox_target.display().to_string());
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = std::env::var("HOME") {
            let support = PathBuf::from(home).join("Library/Application Support");
            let chromium_dirs = [
                support.join("Google/Chrome/NativeMessagingHosts"),
                support.join("Microsoft Edge/NativeMessagingHosts"),
                support.join("BraveSoftware/Brave-Browser/NativeMessagingHosts"),
                support.join("Chromium/NativeMessagingHosts"),
            ];
            for dir in chromium_dirs {
                let target = dir.join(format!("{HOST_NAME}.json"));
                if write_manifest_json(&target, &chrome_manifest).is_ok() {
                    registered_targets.push(target.display().to_string());
                }
            }

            let firefox_target = support
                .join("Mozilla/NativeMessagingHosts")
                .join(format!("{HOST_NAME}.json"));
            if write_manifest_json(&firefox_target, &firefox_manifest).is_ok() {
                registered_targets.push(firefox_target.display().to_string());
            }
        }
    }

    Ok(NativeHostRegistrationReport {
        executable_path: exe_str,
        chrome_manifest_path: chrome_manifest_path.display().to_string(),
        firefox_manifest_path: firefox_manifest_path.display().to_string(),
        allowed_chrome_origins: chrome_manifest.allowed_origins,
        registered_targets,
    })
}

/// Non-blocking startup helper called once when the desktop app launches.
#[cfg(not(mobile))]
pub fn ensure_registered_on_startup() {
    std::thread::spawn(|| {
        if let Err(err) = register_native_messaging_hosts(None) {
            log::warn!("automatic native messaging host registration failed: {err}");
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_valid_chrome_ids_and_rejects_invalid_ones() {
        assert_eq!(
            normalize_chrome_extension_id("OAEAKLIKCPDIKGDEOPMFIBJLJPDHJBFK"),
            Some(PRIMARY_CHROME_EXTENSION_ID.to_string())
        );
        assert_eq!(
            normalize_chrome_extension_id(
                "  chrome-extension://oaeaklikcpdikgdeopmfibjljpdhjbfk/  "
            ),
            Some(PRIMARY_CHROME_EXTENSION_ID.to_string())
        );
        assert_eq!(normalize_chrome_extension_id("*"), None);
        assert_eq!(normalize_chrome_extension_id("chrome-extension://*/"), None);
        assert_eq!(
            normalize_chrome_extension_id("zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz"),
            None
        );
        assert_eq!(normalize_chrome_extension_id("short"), None);
    }

    #[test]
    fn strips_windows_verbatim_prefix() {
        let p = Path::new(r"\\?\C:\Program Files\KalderaShield\kalderashield.exe");
        assert_eq!(
            normalize_host_executable_path(p),
            r"C:\Program Files\KalderaShield\kalderashield.exe"
        );
    }

    #[test]
    fn builds_chrome_manifest_preserving_existing_and_extra_ids() {
        let existing = vec![
            "chrome-extension://kpfigdhocilmaaleckajhnlckmmcidcp/".to_string(),
            "chrome-extension://*/".to_string(),
        ];
        let manifest = build_chrome_host_manifest(
            r"C:\Program Files\KalderaShield\kalderashield.exe",
            &existing,
            Some("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"),
        )
        .expect("manifest must build");

        assert_eq!(manifest.name, HOST_NAME);
        assert_eq!(manifest.host_type, "stdio");
        assert_eq!(
            manifest.allowed_origins,
            vec![
                format!("chrome-extension://{PRIMARY_CHROME_EXTENSION_ID}/"),
                format!("chrome-extension://{LEGACY_CHROME_EXTENSION_ID}/"),
                "chrome-extension://kpfigdhocilmaaleckajhnlckmmcidcp/".to_string(),
                "chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/".to_string(),
            ]
        );
    }

    #[test]
    fn rejects_invalid_extra_chrome_id() {
        let err = build_chrome_host_manifest("/usr/bin/kalderashield", &[], Some("bad-id"))
            .expect_err("invalid ID must be rejected");
        assert!(err.contains("Invalid Chrome extension ID"));
    }

    #[test]
    fn builds_firefox_manifest_with_official_amo_id() {
        let manifest = build_firefox_host_manifest("/usr/bin/kalderashield");
        assert_eq!(manifest.name, HOST_NAME);
        assert_eq!(manifest.allowed_extensions, vec![FIREFOX_EXTENSION_ID]);
    }

    #[test]
    fn resolves_msix_execution_alias_and_unvirtualized_manifest_root() {
        let msix_exe = Path::new(
            r"C:\Program Files\WindowsApps\KalderaShield_7.1.12.0_x64__abc123\kalderashield.exe",
        );
        assert!(is_msix_packaged_executable(msix_exe));
        assert!(!is_msix_packaged_executable(Path::new(
            r"C:\Program Files\KalderaShield\kalderashield.exe"
        )));

        let resolved_exe =
            resolve_native_host_executable(msix_exe, Some(r"C:\Users\alice\AppData\Local"));
        assert!(
            resolved_exe.ends_with("WindowsApps\\kalderashield.exe")
                || resolved_exe.ends_with("WindowsApps/kalderashield.exe")
        );

        let root = resolve_native_host_manifest_root(
            msix_exe,
            Path::new(r"C:\Users\alice\AppData\Roaming\KalderaShield"),
            Some(r"C:\Users\alice"),
        );
        let root_str = root.to_string_lossy();
        assert!(root_str.contains(".kalderashield") && root_str.ends_with("native-host"));
    }
}
