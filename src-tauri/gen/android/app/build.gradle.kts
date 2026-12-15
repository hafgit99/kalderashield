import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}
val releaseKeystorePath = System.getenv("KALDERASHIELD_ANDROID_KEYSTORE_PATH").orEmpty()
val releaseKeyAlias = System.getenv("KALDERASHIELD_ANDROID_KEY_ALIAS").orEmpty()
val releaseKeystorePassword = System.getenv("KALDERASHIELD_ANDROID_KEYSTORE_PASSWORD").orEmpty()
val releaseKeyPassword = System.getenv("KALDERASHIELD_ANDROID_KEY_PASSWORD").orEmpty()
val releaseSigningConfigured = listOf(
    releaseKeystorePath,
    releaseKeyAlias,
    releaseKeystorePassword,
    releaseKeyPassword
).all { it.isNotBlank() }

android {
    compileSdk = 36
    namespace = "com.kalderashield.desktop"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.kalderashield.desktop"
        minSdk = 24
        targetSdk = 36
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    splits {
        abi {
            // Android App Bundle (.aab) tasks manage ABI splits automatically and reject splits.abi.
            val isBundleTask = gradle.startParameter.taskNames.any { it.contains("bundle", ignoreCase = true) }
            isEnable = !isBundleTask
            isUniversalApk = !isBundleTask
            reset()
            include("arm64-v8a", "armeabi-v7a", "x86_64")
        }
    }
    signingConfigs {
        if (releaseSigningConfigured) {
            create("kalderaShieldRelease") {
                storeFile = file(releaseKeystorePath)
                storePassword = releaseKeystorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
                // Android 13+ devices (and Play Integrity on newer releases)
                // refuse to silently verify packages that only carry an APK
                // Signature Scheme v2 signature, surfacing the "package
                // integrity could not be verified" warning. Force all four
                // schemes on so the produced APK passes PackageManager's
                // integrity check on every supported Android version.
                enableV1Signing = false
                enableV2Signing = true
                enableV3Signing = true
                enableV4Signing = false
            }
        }
    }
    buildTypes {
        getByName("debug") {
            applicationIdSuffix = ".debug"
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            isDebuggable = false
            isJniDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            ndk {
                debugSymbolLevel = "NONE"
            }
            if (releaseSigningConfigured) {
                signingConfig = signingConfigs.getByName("kalderaShieldRelease")
            } else {
                logger.warn("Release signing environment variables are missing. Build output will be unsigned.")
            }
            proguardFiles(
                *fileTree(".") { include("**/*.pro") }
                    .plus(getDefaultProguardFile("proguard-android-optimize.txt"))
                    .toList().toTypedArray()
            )
        }
    }
    kotlinOptions {
        jvmTarget = "1.8"
    }
    buildFeatures {
        buildConfig = true
    }
    packaging {
        jniLibs {
            // Keep uncompressed 16 KB ZIP-aligned native libraries for Android 15/16.
            useLegacyPackaging = false
        }
    }
    dependenciesInfo {
        // Omit Google Play's encrypted DEPENDENCY_INFO_BLOCK (0x504b4453) from
        // APK/AAB signing blocks so F-Droid and IzzyOnDroid binary scanners
        // verify clean, reproducible builds with zero proprietary metadata blobs.
        includeInApk = false
        includeInBundle = false
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = "tauri.build.gradle.kts")
