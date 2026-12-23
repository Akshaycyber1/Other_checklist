Java.perform(function () {

    var Build = Java.use("android.os.Build");

    Build.MANUFACTURER.value = "Samsung";
    Build.MODEL.value = "SM-G973F";
    Build.PRODUCT.value = "beyond1";
    Build.BRAND.value = "samsung";
    Build.DEVICE.value = "beyond1";
    Build.FINGERPRINT.value = "samsung/beyond1xx/beyond1:12/SP1A:user/release-keys";

    // QEMU checks bypass
    var SystemProperties = Java.use("android.os.SystemProperties");
    SystemProperties.get.overload('java.lang.String').implementation = function (name) {
        if (name.includes("qemu")) return "0";
        return this.get(name);
    };

    console.log("Emulator bypass active");
});
