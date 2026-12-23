'use strict';

Java.perform(function () {
    console.log("[*] AppsFlyer enum bypass loaded");

    var EnumCls = Java.use(
        "com.appsflyer.internal.AFa1zSDK$19360$AFa1ySDK"
    );

    /* -------------------------------------------------
     * 1) Direct enum value spoof (primary)
     * ------------------------------------------------- */
    try {
        if (EnumCls.FRIDA) {
            var fridaEnum = EnumCls.FRIDA.value;
            console.log("[+] FRIDA original:",
                fridaEnum.AFInAppEventParameterName.value);

            fridaEnum.AFInAppEventParameterName.value = "sys";
            console.log("[+] FRIDA spoofed to:",
                fridaEnum.AFInAppEventParameterName.value);
        }

        if (EnumCls.XPOSED) {
            var xposedEnum = EnumCls.XPOSED.value;
            console.log("[+] XPOSED original:",
                xposedEnum.AFInAppEventParameterName.value);

            xposedEnum.AFInAppEventParameterName.value = "sys";
            console.log("[+] XPOSED spoofed to:",
                xposedEnum.AFInAppEventParameterName.value);
        }
    } catch (e) {
        console.log("[-] Enum value spoof failed:", e);
    }

    /* -------------------------------------------------
     * 2) Constructor hook (fallback / safety net)
     * ------------------------------------------------- */
    try {
        EnumCls.$init.implementation = function (str) {
            if (str === "frd" || str === "xps") {
                console.log("[BYPASS] Enum constructor:", str, "→ sys");
                str = "sys";
            }
            return this.$init(str);
        };
    } catch (e) {
        console.log("[-] Enum constructor hook failed:", e);
    }

    /* -------------------------------------------------
     * 3) String-based detection fallback
     * ------------------------------------------------- */
    try {
        var StringCls = Java.use("java.lang.String");
        StringCls.contains.implementation = function (s) {
            if (s) {
                var t = s.toLowerCase();
                if (t.indexOf("frida") !== -1 || t.indexOf("xposed") !== -1) {
                    console.log("[BYPASS] String.contains blocked →", s);
                    return false;
                }
            }
            return this.contains.call(this, s);
        };
    } catch (e) {
        console.log("[-] String.contains hook failed:", e);
    }

    console.log("[✓] AppsFlyer FRIDA/XPOSED enum bypass active");
});
