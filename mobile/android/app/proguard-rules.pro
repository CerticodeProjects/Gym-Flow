# ProGuard / R8 rules for GymFlow Mobile (React Native + Expo + Hermes)

# React Native core, Hermes, JNI & TurboModules
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.react.bridge.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-keep class com.facebook.fresco.** { *; }

# Expo Modules Core & native plugins (Camera, SQLite, Notifications, Audio, Speech, SecureStore)
-keep class expo.modules.** { *; }
-keep interface expo.modules.** { *; }
-keepclassmembers class * extends expo.modules.kotlin.modules.Module { *; }
-keepclassmembers class * implements expo.modules.core.interfaces.Package { *; }
-keepclassmembers class * implements expo.modules.kotlin.records.Record { *; }

# Navigation, Gesture Handler, Safe Area, SVG, Biometrics
-keep class com.swmansion.gesturehandler.** { *; }
-keep class com.swmansion.rnscreens.** { *; }
-keep class com.horcrux.svg.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }
-keep class androidx.biometric.** { *; }

# MLKit Barcode Scanner & Google Play Services (expo-camera)
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.libraries.barhopper.** { *; }

# Keep Android BroadcastReceivers / Services (expo-notifications)
-keep class * extends android.content.BroadcastReceiver
-keep class * extends android.app.Service

# OkHttp / Okio / Kotlin optional references
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn com.facebook.jni.**
