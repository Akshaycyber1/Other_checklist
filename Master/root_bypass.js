'use strict';

Java.perform(function () {
    console.log("[+] Anti-Frida JS loaded");

    // Hide frida strings
    var String = Java.use("java.lang.String");
    String.contains.implementation = function (str) {
        if (str && (
            str.indexOf("frida") !== -1 ||
            str.indexOf("gum-js-loop") !== -1 ||
            str.indexOf("gadget") !== -1
        )) {
            console.log("[ANTI-FRIDA] String.contains blocked → " + str);
            return false;
        }
        return this.contains.call(this, str);
    };

    // Debugger check
    var Debug = Java.use("android.os.Debug");
    Debug.isDebuggerConnected.implementation = function () {
        console.log("[ANTI-FRIDA] Debugger check bypassed");
        return false;
    };
});
