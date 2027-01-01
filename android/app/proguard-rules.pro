# Keep Capacitor Core & Plugins
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep Google Mobile Ads (AdMob) & UMP Consent SDK
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-keep class com.getcapacitor.community.admob.** { *; }

# Keep RevenueCat & Google Play Billing
-keep class com.revenuecat.purchases.** { *; }
-keep class com.android.billingclient.** { *; }

# Preserve source/line info for Play Console crash symbolication
-keepattributes SourceFile,LineNumberTable
-dontwarn com.google.android.gms.**
-dontwarn com.revenuecat.purchases.**
