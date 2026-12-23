// lightweight.js
Java.perform(function() {
    try {
        var Target = Java.use("io.sentry.android.core.internal.util.h");
        Target.a.implementation = function() {
            console.log("[+] Root check bypassed!");
            return false;
        };
    } catch(e) {}
});