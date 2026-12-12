plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "com.roletalive.app"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.roletalive.app"
        minSdk = 26
        targetSdk = 34 // 35 limitaria o serviço dataSync a 6h por dia
        versionCode = 2; versionName = "1.0.2"
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("org.nanohttpd:nanohttpd:2.3.1")
    implementation("org.java-websocket:Java-WebSocket:1.5.7")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
