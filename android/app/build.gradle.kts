plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.spocoi.app"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        // Same identifier as the iOS app.
        applicationId = "com.spocoi.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        debug {
            // The emulator reaches the Mac's `npm run dev` at 10.0.2.2.
            buildConfigField("String", "API_BASE", "\"http://10.0.2.2:3000/api/ios\"")
        }
        release {
            // www, not the apex domain: the redirect would drop the Authorization header.
            buildConfigField("String", "API_BASE", "\"https://www.spocoi.com/api/ios\"")
            isMinifyEnabled = false
        }
        // The release app, signed with the debug key so it installs on a phone
        // for testing. The Play Store build needs a real key instead.
        create("preview") {
            initWith(getByName("release"))
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
}
