// language: JavaScript (Frida), file: flutter_ssl_burp.js
// target: Flutter APK — SSL pinning bypass → Burp traffic
// *4-level fallback: symbol → pattern → offset → scanSync*

'use strict';
const TAG = "[FLUTTER-SSL]";
function log(m) { console.log(TAG + " " + m); }

function hookFlutter() {
    const flutter = Process.findModuleByName("libflutter.so");
    if (!flutter) { log("libflutter.so not loaded"); return; }
    log("libflutter.so base=" + flutter.base + " size=" + flutter.size + " arch=" + Process.arch);

    // LEVEL 1 — symbol
    for (const sym of ["ssl_verify_peer_cert", "ssl_crypto_x509_session_verify_cert_chain"]) {
        const a = Module.findExportByName("libflutter.so", sym);
        if (a) {
            Interceptor.attach(a, {
                onLeave(rv) { rv.replace(0x0); log("✓ L1 symbol " + sym); }
            });
            return;
        }
    }

    // LEVEL 2 — pattern arm64
    const pats = [
        "FD 7B BF A9 FD 03 00 91 F4 4F 02 A9 FD 7B 02 A9",
        "FD 7B BF A9 FD 03 00 91 F3 0B 00 F9 F4 4F 02 A9",
        "FD 7B BF A9 FD 03 00 91 F3 0B 00 F9 F4 4F 03 A9"
    ];
    let hit = false;
    for (const p of pats) {
        Memory.scan(flutter.base, flutter.size, p, {
            onMatch(addr) {
                Interceptor.attach(addr, {
                    onLeave(rv) { rv.replace(0x0); log("✓ L2 pattern @" + addr); }
                });
                hit = true;
            }
        });
    }
    if (hit) return;

    // LEVEL 3 — offset fallback arm64 Flutter 3.x
    for (const off of [0x773354, 0x781690, 0x55c010, 0x7b0f10, 0x84af03]) {
        try {
            Interceptor.attach(flutter.base.add(off), {
                onLeave(rv) { rv.replace(0x0); log("✓ L3 offset 0x" + off.toString(16)); }
            });
            return;
        } catch (e) {}
    }

    // LEVEL 4 — scanSync prologue hunt
    for (const p of ["FD 7B BF A9", "FD 7B BE A9"]) {
        const ms = Memory.scanSync(flutter.base, flutter.size, p);
        for (const m of ms.slice(0, 40)) {
            try {
                Interceptor.attach(m.address, {
                    onLeave(rv) { rv.replace(0x0); log("✓ L4 scanSync @" + m.address); }
                });
                return;
            } catch (e) {}
        }
    }
    log("✗ sab fail — exact offset chahiye");
}

function hookNative() {
    for (const lib of ["libssl.so", "libboringssl.so", "libconscrypt_jni.so"]) {
        if (!Process.findModuleByName(lib)) continue;
        const a = Module.findExportByName(lib, "SSL_CTX_set_custom_verify");
        if (a) {
            Interceptor.replace(a, new NativeCallback((ssl, mode, cb) => {
                const ok = new NativeCallback(() => 0, "int", ["pointer", "pointer"]);
                return a.call(ssl, mode, ok);
            }, "void", ["pointer", "int", "pointer"]));
            log("native SSL hooked: " + lib);
        }
    }
}

function hookJava() {
    Java.perform(function() {
        try {
            const T = Java.use("com.android.org.conscrypt.TrustManagerImpl");
            T.verifyChain.implementation = function(u) { return u; };
            T.checkTrustedRecursive.implementation = function() { return Java.use("java.util.ArrayList").$new(); };
        } catch (e) {}
        try {
            const TA = Java.registerClass({
                name: "com.ssl.TrustAll",
                implements: [Java.use("javax.net.ssl.X509TrustManager")],
                methods: { checkClientTrusted() {}, checkServerTrusted() {}, getAcceptedIssuers() { return []; } }
            });
            const SC = Java.use("javax.net.ssl.SSLContext");
            SC.init.overload("[Ljavax.net.ssl.KeyManager;", "[Ljavax.net.ssl.TrustManager;", "java.security.SecureRandom")
                .implementation = function(km, tm, sr) { return this.init(km, [TA.$new()], sr); };
        } catch (e) {}
        try {
            const P = Java.use("okhttp3.CertificatePinner");
            P.check.overload("java.lang.String", "java.util.List").implementation = function() {};
            if (P["check$okhttp"]) P["check$okhttp"].implementation = function() {};
        } catch (e) {}
        try {
            const H = Java.use("javax.net.ssl.HttpsURLConnection");
            H.setSSLSocketFactory.implementation = function() {};
            H.setHostnameVerifier.implementation = function() {};
        } catch (e) {}
    });
}

setTimeout(function() {
    hookFlutter();
    hookNative();
    hookJava();
    log("✓ loaded — Burp traffic ready");
}, 1500);

// late libflutter.so load handle
setInterval(function() {
    if (!globalThis.__fl && Process.findModuleByName("libflutter.so")) {
        globalThis.__fl = true;
        hookFlutter();
    }
}, 3000);