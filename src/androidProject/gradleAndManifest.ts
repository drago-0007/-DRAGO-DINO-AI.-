import { ProjectFile } from './types';

export const GRADLE_AND_MANIFEST_FILES: ProjectFile[] = [
  {
    path: 'settings.gradle.kts',
    language: 'gradle',
    category: 'Build & Config',
    summary: 'Root Gradle settings declaring repositories and the :app module.',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "DragoDinoAI"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    language: 'gradle',
    category: 'Build & Config',
    summary: 'Top-level Gradle build file declaring Android, Kotlin, and Compose plugins.',
    content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.compose) apply false
}
`,
  },
  {
    path: 'gradle.properties',
    language: 'properties',
    category: 'Build & Config',
    summary: 'JVM memory, AndroidX, and Kotlin build configuration flags.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
org.gradle.parallel=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    category: 'Build & Config',
    summary: 'Gradle wrapper pinned to 8.10.2 for AGP 8.7.x compatibility.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'gradle/libs.versions.toml',
    language: 'toml',
    category: 'Build & Config',
    summary: 'Centralized Gradle version catalog for AndroidX, Compose, Coroutines, and JUnit.',
    content: `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
lifecycle = "2.8.7"
activityCompose = "1.9.3"
composeBom = "2024.12.01"
coroutines = "1.9.0"
junit = "4.13.2"
androidxJunit = "1.2.1"
espresso = "3.6.1"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
androidx-lifecycle-runtime-compose = { group = "androidx.lifecycle", name = "lifecycle-runtime-compose", version.ref = "lifecycle" }
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycle" }
androidx-activity-ktx = { group = "androidx.activity", name = "activity-ktx", version.ref = "activityCompose" }
androidx-activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
androidx-compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
androidx-compose-ui = { group = "androidx.compose.ui", name = "ui" }
androidx-compose-ui-graphics = { group = "androidx.compose.ui", name = "ui-graphics" }
androidx-compose-ui-tooling = { group = "androidx.compose.ui", name = "ui-tooling" }
androidx-compose-ui-tooling-preview = { group = "androidx.compose.ui", name = "ui-tooling-preview" }
androidx-compose-material3 = { group = "androidx.compose.material3", name = "material3" }
androidx-compose-material-icons-extended = { group = "androidx.compose.material", name = "material-icons-extended" }
kotlinx-coroutines-android = { group = "org.jetbrains.kotlinx", name = "kotlinx-coroutines-android", version.ref = "coroutines" }
junit = { group = "junit", name = "junit", version.ref = "junit" }
androidx-junit = { group = "androidx.test.ext", name = "junit", version.ref = "androidxJunit" }
androidx-espresso-core = { group = "androidx.test.espresso", name = "espresso-core", version.ref = "espresso" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'gradle',
    category: 'Build & Config',
    summary: 'Application module configuration targeting SDK 35 with minSdk 26 and Jetpack Compose.',
    content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.dragodino.ai"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.dragodino.ai"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.kotlinx.coroutines.android)

    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
`,
  },
  {
    path: 'app/proguard-rules.pro',
    language: 'proguard',
    category: 'Build & Config',
    summary: 'R8 keep rules for the AccessibilityService, Foreground Service, and app components.',
    content: `# Keep Android framework-instantiated services
-keep class com.dragodino.ai.capture.ScreenCaptureService { *; }
-keep class com.dragodino.ai.control.DinoAccessibilityService { *; }
-keep class com.dragodino.ai.DragoDinoApp { *; }
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Permissions (MediaProjection foreground service, notifications), services, and package visibility queries for Chrome.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Required for Android 14+ MediaProjection foreground service -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />

    <!-- Required on Android 13+ to show Pause / Resume / Stop notification controls -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Allow checking whether Google Chrome is installed (Android 11+ package visibility) -->
    <queries>
        <package android:name="com.android.chrome" />
        <package android:name="com.chrome.beta" />
        <package android:name="com.chrome.dev" />
        <package android:name="com.chrome.canary" />
    </queries>

    <!-- Note: No INTERNET permission is declared. All processing is strictly local on-device. -->

    <application
        android:name=".DragoDinoApp"
        android:allowBackup="false"
        android:dataExtractionRules="@xml/backup_rules"
        android:fullBackupContent="false"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.DragoDinoAI"
        tools:targetApi="35">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:theme="@style/Theme.DragoDinoAI">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".capture.ScreenCaptureService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="mediaProjection" />

        <service
            android:name=".control.DinoAccessibilityService"
            android:exported="true"
            android:label="@string/accessibility_service_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

    </application>

</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/accessibility_service_config.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'AccessibilityService metadata enabling gesture dispatch with window text reading disabled; package filtering is performed in code so leaving Chrome triggers immediate auto-pause.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="false"
    android:description="@string/accessibility_service_description"
    android:notificationTimeout="100"
    android:settingsActivity="com.dragodino.ai.MainActivity" />
`,
  },
  {
    path: 'app/src/main/res/xml/backup_rules.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Disables cloud backup of local app data for privacy hygiene.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="sharedpref" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="sharedpref" path="." />
    </device-transfer>
</data-extraction-rules>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Localized string resources including clear accessibility and notification consent descriptions.',
    content: `<resources>
    <string name="app_name">DRAGO DINO AI</string>
    <string name="accessibility_service_label">DRAGO DINO AI Gesture Controller</string>
    <string name="accessibility_service_description">
        Allows DRAGO DINO AI to send permitted tap gestures strictly inside Google Chrome
        for the original chrome://dino game when you explicitly press Start.
        Window text content is never read. It inspects only the foreground app package name
        so control pauses immediately whenever you leave Chrome.
    </string>
    <string name="notification_channel_name">Screen Capture Controller</string>
    <string name="notification_channel_description">
        Shows live status and Pause, Resume, and Stop controls while screen capture is active.
    </string>
    <string name="action_pause">Pause</string>
    <string name="action_resume">Resume</string>
    <string name="action_stop">Stop</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Base light Material theme used before Compose draws its first frame.',
    content: `<resources>
    <style name="Theme.DragoDinoAI" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-night/themes.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Base dark Material theme used before Compose draws its first frame.',
    content: `<resources>
    <style name="Theme.DragoDinoAI" parent="android:Theme.Material.NoActionBar">
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_stat_dino.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Monochrome vector icon displayed in the ongoing MediaProjection foreground notification.',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24"
    android:tint="#FFFFFF">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M13,3h6v5h-2v1h-2v3h1v2h-2v2h-1v4h-2v-3h-2v3H7v-4H5v-2H3v-4h2v2h2v-1h2v-1h2V8h2V3zM16,5h-1v1h1V5z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Adaptive launcher icon background layer.',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0F766E"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Adaptive launcher icon foreground silhouette.',
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:scaleX="2.4"
        android:scaleY="2.4"
        android:translateX="25.2"
        android:translateY="25.2">
        <path
            android:fillColor="#F8FAFC"
            android:pathData="M13,3h6v5h-2v1h-2v3h1v2h-2v2h-1v4h-2v-3h-2v3H7v-4H5v-2H3v-4h2v2h2v-1h2v-1h2V8h2V3zM16,5h-1v1h1V5z" />
    </group>
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Adaptive launcher icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    summary: 'Round adaptive launcher icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: '.gitignore',
    language: 'properties',
    category: 'Build & Config',
    summary: 'Standard Android Studio and Gradle ignore rules.',
    content: `*.iml
.gradle/
/local.properties
/.idea/
.DS_Store
/build/
/app/build/
/captures/
.externalNativeBuild/
.cxx/
*.apk
*.aab
*.keystore
*.jks
`,
  },
  {
    path: '.github/workflows/android-build.yml',
    language: 'properties',
    category: 'Build & Config',
    summary: 'GitHub Actions CI workflow (standalone repo root) running JVM unit tests and building the debug APK on JDK 17 + Gradle 8.10.2 + Android SDK 35.',
    content: `name: Android Debug APK Build

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: android-debug-build-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  build-android:
    name: Test & Build DRAGO DINO AI Debug APK
    runs-on: ubuntu-latest
    timeout-minutes: 30

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Verify project directory and Gradle config
        run: |
          test -f settings.gradle.kts
          test -f build.gradle.kts
          test -f app/build.gradle.kts
          test -f gradle/libs.versions.toml
          test -f gradle/wrapper/gradle-wrapper.properties
          echo "Verified Android project files in $(pwd)"

      - name: Set up JDK 17 (Temurin)
        uses: actions/setup-java@v5
        with:
          distribution: temurin
          java-version: '17'

      - name: Ensure Android SDK 35 platform and build-tools are installed
        run: |
          SDK_ROOT="\${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
          if [ -z "$SDK_ROOT" ]; then
            echo "ANDROID_HOME is not set on runner." >&2
            exit 1
          fi
          SDKMANAGER="$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager"
          if [ ! -x "$SDKMANAGER" ]; then
            SDKMANAGER="$(find "$SDK_ROOT/cmdline-tools" -name sdkmanager -type f 2>/dev/null | head -n 1 || true)"
          fi
          if [ -n "$SDKMANAGER" ] && [ -x "$SDKMANAGER" ]; then
            yes | "$SDKMANAGER" --licenses >/dev/null || true
            "$SDKMANAGER" "platform-tools" "platforms;android-35" "build-tools;35.0.0"
          else
            echo "sdkmanager not found; relying on preinstalled SDK at $SDK_ROOT"
          fi

      - name: Set up Gradle 8.10.2
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'

      - name: Select Gradle wrapper or pinned Gradle binary
        id: gradle_cmd
        run: |
          if [ -f ./gradlew ] && [ -f gradle/wrapper/gradle-wrapper.jar ]; then
            chmod +x ./gradlew
            echo "cmd=./gradlew" >> "$GITHUB_OUTPUT"
            echo "Using repository Gradle wrapper (./gradlew)"
          else
            echo "cmd=gradle" >> "$GITHUB_OUTPUT"
            echo "gradlew or gradle-wrapper.jar is absent; using Gradle 8.10.2 from setup-gradle"
          fi

      - name: Show Java and Gradle versions
        run: |
          java -version
          \${{ steps.gradle_cmd.outputs.cmd }} --version

      - name: Run JVM unit tests
        run: |
          set -o pipefail
          \${{ steps.gradle_cmd.outputs.cmd }} --no-daemon testDebugUnitTest --console=plain 2>&1 | tee gradle-test.log

      - name: Build Android debug APK
        run: |
          set -o pipefail
          \${{ steps.gradle_cmd.outputs.cmd }} --no-daemon assembleDebug --console=plain 2>&1 | tee gradle-build.log

      - name: Write failure summary
        if: failure()
        run: |
          {
            echo "## Build / Test Failure Summary"
            echo ""
            for log in gradle-test.log gradle-build.log; do
              if [ -f "$log" ]; then
                echo "### $log"
                echo '\`\`\`text'
                MATCHES=$(grep -nE '^> Task .* FAILED|^FAILURE:|^e: |^ERROR:|AAPT:|Execution failed for task|AssertionError|Exception|Caused by:|What went wrong|FAILED$' -A 3 "$log" | head -n 100 || true)
                if [ -n "$MATCHES" ]; then
                  printf '%s\n' "$MATCHES"
                else
                  tail -n 80 "$log"
                fi
                echo '\`\`\`'
                echo ""
              fi
            done
          } >> "$GITHUB_STEP_SUMMARY"

      - name: Upload debug APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: DragoDinoAI-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          retention-days: 30
          if-no-files-found: error

      - name: Upload JVM unit test reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: DragoDinoAI-test-reports
          path: |
            app/build/reports/tests/testDebugUnitTest/
            app/build/test-results/testDebugUnitTest/
          retention-days: 30
          if-no-files-found: ignore

      - name: Upload Gradle build logs
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: DragoDinoAI-build-log
          path: |
            gradle-test.log
            gradle-build.log
          retention-days: 30
          if-no-files-found: ignore
`,
  },
];
