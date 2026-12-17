plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

android {
    namespace = "com.layogtima.drums"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.layogtima.drums"
        minSdk = 26
        targetSdk = 36
        // The web wrapper in ../android took the numbers below 100.
        versionCode = 100
        versionName = "2.0"
        externalNativeBuild { cmake { arguments += "-DANDROID_STL=c++_shared" } }
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }
    // The real key lives outside this folder, and its password only in the head of whoever types it into release.sh.
    val key = System.getenv("DRUMS_KEYSTORE")
    if (key != null) {
        signingConfigs.create("upload") {
            storeFile = file(key)
            storePassword = System.getenv("DRUMS_KEY_PASSWORD")
            keyAlias = "upload"
            keyPassword = System.getenv("DRUMS_KEY_PASSWORD")
        }
    }
    buildTypes {
        debug {
            // A name of its own, so a test build sits beside the one from Play.
            applicationIdSuffix = ".dev"
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("upload")
            // For Play to make sense of a crash in the sound engine.
            ndk { debugSymbolLevel = "SYMBOL_TABLE" }
        }
        // The one to try on a phone: as quick as the release, but signed and named as a test build.
        create("preview") {
            initWith(getByName("release"))
            applicationIdSuffix = ".dev"
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        prefab = true
    }
    ndkVersion = "28.2.13676358"
    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }
    lint {
        warningsAsErrors = false
        // New library versions appear weekly; they are taken on purpose, not by nagging.
        disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion")
    }
}

kotlin { jvmToolchain(17) }

// The book is not kept twice: it is written here from the web app's copy.
val checkBook by tasks.registering {
    val book = layout.projectDirectory.file("src/main/assets/book.json").asFile
    doLast {
        if (!book.exists()) throw GradleException("The book is missing. Run `pnpm export-android` in ../app first.")
    }
}
tasks.named("preBuild") { dependsOn(checkBook) }

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.12.4")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.10.0")
    implementation("androidx.datastore:datastore:1.2.1")
    implementation("com.google.oboe:oboe:1.10.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    testImplementation("junit:junit:4.13.2")
}
