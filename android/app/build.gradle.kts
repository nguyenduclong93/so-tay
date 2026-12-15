plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val vCode = (project.findProperty("versionCode") as String?)?.toInt() ?: 1

// Repo nguồn của bản build: quyết định web app nạp trong app (GitHub Pages) và nơi app tự tìm bản cập nhật.
// Trên GitHub Actions tự lấy từ GITHUB_REPOSITORY (chủ/tên repo), nên fork là tự trỏ về repo của mình.
// Build trên máy: thêm -PstRepo=chu/so-tay. Dùng tên miền riêng cho web: -PstWebUrl=https://... hoặc biến ST_WEB_URL.
val stRepo = (project.findProperty("stRepo") as String?) ?: System.getenv("GITHUB_REPOSITORY") ?: run {
    logger.warn("Chưa biết repo nguồn: thêm -PstRepo=chu/so-tay, tạm dùng chu-repo/so-tay")
    "chu-repo/so-tay"
}
val stOwner = stRepo.substringBefore('/').lowercase()
val stName = stRepo.substringAfter('/')
val stWebUrl = ((project.findProperty("stWebUrl") as String?) ?: System.getenv("ST_WEB_URL")
    ?: "https://$stOwner.github.io/$stName/").let { if (it.endsWith("/")) it else "$it/" }
val stUpdateBase = "https://raw.githubusercontent.com/$stRepo/main/apk/"

android {
    namespace = "vn.sotay.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "vn.sotay.app"
        minSdk = 26
        targetSdk = 35
        versionCode = vCode
        versionName = "1.$vCode"
        buildConfigField("String", "WEB_URL", "\"$stWebUrl\"")
        buildConfigField("String", "UPDATE_BASE", "\"$stUpdateBase\"")
    }
    buildFeatures { buildConfig = true }
    signingConfigs {
        create("release") {
            val ks = System.getenv("ST_KEYSTORE")
            if (ks != null) {
                storeFile = file(ks)
                storePassword = System.getenv("ST_PASS")
                keyAlias = "sotay"
                keyPassword = System.getenv("ST_PASS")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
}
