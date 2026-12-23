// hook_encrypted_prefs.js
Java.perform(function () {
    try {
        var EncryptedSharedPreferences = Java.use("androidx.security.crypto.EncryptedSharedPreferences");
    } catch (e) {
        // Class may not be directly accessible; that's OK — we'll hook lower-level APIs
    }

    // Hook EncryptedSharedPreferences.getString(name, def)
    try {
        var ESP = Java.use("androidx.security.crypto.EncryptedSharedPreferences");
        ESP.getString.overload('java.lang.String', 'java.lang.String').implementation = function (key, defVal) {
            var result = this.getString(key, defVal); // call original
            try {
                console.log("[ESP.getString] key(encrypted?)=" + key + " => value(plaintext)='" + result + "'");
            } catch (err) {}
            return result;
        };
        console.log("[*] Hooked EncryptedSharedPreferences.getString()");
    } catch (e) {
        // If class or method not found we still continue to hook Cipher as fallback
        // console.log("ESP hook failed:", e);
    }

    // Hook javax.crypto.Cipher.doFinal for byte[] -> byte[] results (catch decrypted blobs)
    try {
        var Cipher = Java.use("javax.crypto.Cipher");
        // overloads exist; hook the doFinal(byte[]) variant
        Cipher.doFinal.overload('[B').implementation = function (input) {
            var out = this.doFinal(input); // original
            try {
                if (out !== null) {
                    // try to make a UTF-8 string
                    var StringClass = Java.use("java.lang.String");
                    var s = StringClass.$new(out, "UTF-8");
                    // Filter to avoid flooding logs with binary data; adjust heuristics as needed
                    if (s.length() > 0 && s.match(/^[\x20-\x7E\r\n\t]+$/)) {
                        console.log("[Cipher.doFinal] decrypted utf8: " + s);
                    } else {
                        // print hex preview if binary
                        var hex = Array.prototype.map.call(out, function (b) {
                            var v = (b & 0xff).toString(16);
                            return (v.length === 1 ? '0' + v : v);
                        }).join('');
                        console.log("[Cipher.doFinal] decrypted (hex preview): " + hex.slice(0, 256));
                    }
                }
            } catch (err) {
                // ignore parse errors
            }
            return out;
        };
        console.log("[*] Hooked Cipher.doFinal([B])");
    } catch (e) {
        console.log("[-] Failed to hook Cipher.doFinal: " + e);
    }

    // Optional: hook SharedPreferences.getString to catch calls after EncryptedSharedPreferences delegates
    try {
        var SP = Java.use("android.app.SharedPreferences$Editor"); // not directly for get, but left as note
    } catch (e) {}

});
