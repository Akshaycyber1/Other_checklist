Java.perform(function () {

    var Build = Java.use("android.os.Build");

    Build.FINGERPRINT.value = "google/redfin/redfin:13/TP1A.220624.021/8819323:user/release-keys";
    Build.MODEL.value = "Pixel 6";
    Build.MANUFACTURER.value = "Google";
    Build.BRAND.value = "google";
    Build.DEVICE.value = "redfin";
    Build.PRODUCT.value = "redfin";

    console.log("[ANTI-EMULATOR] Build props spoofed");
});
