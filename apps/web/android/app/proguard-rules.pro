# MANDALOTIM App - ProGuard / R8 Release Rules

-keepattributes *Annotation*,Signature,Exceptions,JavascriptInterface,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# App native bridge & WebView JavascriptInterface methods
-keep class id.sch.mandualotim.app.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class android.webkit.** { *; }

# Capacitor core & plugins
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep public class * extends com.getcapacitor.Plugin { *; }

# Cordova plugin compatibility
-keep public class * extends org.apache.cordova.* {
    public <methods>;
    public <fields>;
}
-dontwarn org.apache.cordova.**
