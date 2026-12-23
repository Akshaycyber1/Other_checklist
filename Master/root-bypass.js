Java.perform(() => {
    const SystemProperties = Java.use("android.os.SystemProperties");
    SystemProperties.get.overload("java.lang.String").implementation = function (key) {
        if (key.includes("ro.build.tags")) return "release-keys";
        if (key.includes("ro.debuggable")) return "0";
        if (key.includes("ro.secure")) return "1";
        if (key.includes("ro.product.device")) return "samsung";
        if (key.includes("ro.product.model")) return "SM-G960F";
        return this.get(key);
    };

    // -> Hook for Root Apps detection
    const File = Java.use("java.io.File");
    File.exists.implementation = function () {
        const path = this.getAbsolutePath();
        const blockList = ["/su", "/magisk", "/system/bin/su", "/system/xbin/su",
                           "/system/app/Superuser.apk", "/system/etc/init/su.rc",
                           "/sbin/su", "/sbin/magisk"]
        if (blockList.includes(path)) return false;
        return this.exists();
    };

    // -> Hook for “isDebuggable”
    const Build = Java.use("android.os.Build");
    Build.TAGS.value = "release-keys";

    // -> Hook for Frida tracing detection
    const Debug = Java.use("android.os.Debug");
    Debug.isDebuggerConnected.implementation = function () { return false; };
    Debug.waitingForDebugger.implementation = function () { return false; };

    // -> Hook “Build.FINGERPRINT”
    Build.FINGERPRINT.value = "samsung/g930fxx/g930f:10/NRD90M/G930FXXU1DQJ1:user/release-keys";

    console.log("[+] Advanced Root Detection Bypass ACTIVE");
});
