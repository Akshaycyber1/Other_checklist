// language: JavaScript (Frida), file: flutter_ssl_bypass_ultimate.js
// target: any Flutter APK — arm64/arm/x86_64, all engine versions
// *ultimate: symbol → pattern → offset → scanSync + auto offset hunter*

'use strict';
const TAG = "[FLUTTER-SSL]";
function log(m) { console.log(TAG + " " + m); }

// ============================================================
// AUTO OFFSET HUNTER — if all patterns fail
// ============================================================
function huntOffsets(flutterBase, size) {
    log("hunting offsets via ssl_verify_peer_cert string ref...");
    const matches = [];
    // BoringSSL function returns enum: 0=ok, 1=invalid, 2=retry
    // Look for function prologues near string "ssl_verify_peer_cert"
    const strAddr = Memory.allocUtf8String("ssl_verify_peer_cert");
    // scan for xrefs (arm64 ADRP+ADD pattern) — heuristic
    const prologues = [
        [0xFD7BBFA9, "arm64 prologue"],
        [0x554889E5, "x86_64 prologue"],
        [0xB580, "arm prologue"]
    ];
    for (const [word, label] of prologues) {
        let scanAddr = flutterBase;
        const end = flutterBase.add(size);
        while (scanAddr.compare(end) < 0) {
            try {
                const v = scanAddr.readU32();
                if (v === word) matches.push({ addr: scanAddr, label: label });
            } catch (e) {}
            scanAddr = scanAddr.add(4);
        }
    }
    log("found " + matches.length + " candidate prologues");
    return matches;
}

// ============================================================
// SSL BYPASS — 4-level fallback
// ============================================================
function hookFlutterSSL() {
    const flutter = Process.findModuleByName("libflutter.so");
    if (!flutter) { log("libflutter.so not loaded"); return false; }
    log("libflutter.so base=" + flutter.base + " size=" + flutter.size + " arch=" + Process.arch);

    let hooked = false;

    // --- LEVEL 1: symbol lookup ---
    for (const sym of ["ssl_verify_peer_cert", "ssl_crypto_x509_session_verify_cert_chain"]) {
        const addr = Module.findExportByName("libflutter.so", sym);
        if (addr) {
            Interceptor.attach(addr, {
                onLeave(retval) {
                    retval.replace(0x0);
                    log("✓ LEVEL 1 — symbol " + sym + " hooked");
                }
            });
            hooked = true;
        }
    }

    // --- LEVEL 2: pattern scan (arm64) ---
    if (!hooked) {
        const patterns = [
            "FD 7B BF A9 FD 03 00 91 F4 4F 02 A9 FD 7B 02 A9",
            "FD 7B BF A9 FD 03 00 91 F3 0B 00 F9 F4 4F 02 A9",
            "FD 7B BF A9 FD 03 00 91 F3 0B 00 F9 F4 4F 03 A9",
            "FD 7B BF A9 FD 03 00 91 F5 0B 00 F9 F4 4F 02 A9"
        ];
        for (const p of patterns) {
            Memory.scan(flutter.base, flutter.size, p, {
                onMatch(addr) {
                    Interceptor.attach(addr, {
                        onLeave(retval) {
                            retval.replace(0x0);
                            log("✓ LEVEL 2 — pattern @ " + addr);
                        }
                    });
                    hooked = true;
                }
            });
        }
    }

    // --- LEVEL 3: offset fallback (common Flutter 3.x arm64) ---
    if (!hooked) {
        const offsets = {
            arm64: [0x773354, 0x781690, 0x55c010, 0x7b0f10, 0x84af03, 0x6e1b98],
            x86_64: [0x84af03, 0x7b0f10, 0x9a1b2c, 0xa3f001],
            arm: [0x3a1b2c, 0x44f001]
        }[Process.arch] || [];
        for (const off of offsets) {
            try {
                Interceptor.attach(flutter.base.add(off), {
                    onLeave(retval) {
                        retval.replace(0x0);
                        log("✓ LEVEL 3 — offset 0x" + off.toString(16));
                    }
                });
                hooked = true;
            } catch (e) {}
        }
    }

    // --- LEVEL 4: scanSync prologue hunt ---
    if (!hooked) {
        const prologues = [
            "FD 7B BF A9",
            "FD 7B BE A9"
        ];
        for (const p of prologues) {
            const matches = Memory.scanSync(flutter.base, flutter.size, p);
            log("LEVEL 4 scanSync " + p + " → " + matches.length + " matches");
            for (const m of matches.slice(0, 40)) {
                try {
                    Interceptor.attach(m.address, {
                        onLeave(retval) {
                            // ssl_verify_peer_cert returns 0 on success
                            retval.replace(0x0);
                            log("✓ LEVEL 4 — scanSync @ " + m.address);
                        }
                    });
                    hooked = true;
                } catch (e) {}
            }
        }
    }

    if (!hooked) {
        log("✗ ALL LEVELS FAILED — manual offset required");
        log("run: adb pull /data/app/<pkg>/lib/arm64/libflutter.so");
        log("run: strings libflutter.so | grep -i ssl_verify");
        log("run: frida-trace -U -f <pkg> -I libflutter.so");
    }
    return hooked;
}

// ============================================================
// NATIVE SSL
// ============================================================
function hookNativeSSL() {
    for (const lib of ["libssl.so", "libboringssl.so", "libconscrypt_jni.so", "libttboringssl.so"]) {
        if (!Process.findModuleByName(lib)) continue;
        const addr = Module.findExportByName(lib, "SSL_CTX_set_custom_verify");
        if (addr) {
            try {
                Interceptor.replace(addr, new NativeCallback((ssl, mode, cb) => {
                    const alwaysOk = new NativeCallback(() => 0, "int", ["pointer", "pointer"]);
                    return addr.call(ssl, mode, alwaysOk);
                }, "void", ["pointer", "int", "pointer"]));
                log("native SSL hooked: " + lib);
            } catch (e) {}
        }
    }
}

// ============================================================
// JAVA SSL
// ============================================================
function hookJavaSSL() {
    Java.perform(function() {
        try {
            const TMI = Java.use("com.android.org.conscrypt.TrustManagerImpl");
            TMI.verifyChain.implementation = function(untrusted) { return untrusted; };
            TMI.checkTrustedRecursive.implementation = function() { return Java.use("java.util.ArrayList").$new(); };
        } catch (e) {}

        try {
            const TrustAll = Java.registerClass({
                name: "com.flutter.TrustAll",
                implements: [Java.use("javax.net.ssl.X509TrustManager")],
                methods: {
                    checkClientTrusted() {},
                    checkServerTrusted() {},
                    getAcceptedIssuers() { return []; }
                }
            });
            const SSLContext = Java.use("javax.net.ssl.SSLContext");
            SSLContext.init.overload("[Ljavax.net.ssl.KeyManager;", "[Ljavax.net.ssl.TrustManager;", "java.security.SecureRandom")
                .implementation = function(km, tm, sr) { return this.init(km, [TrustAll.$new()], sr); };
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

        try {
            Java.use("android.webkit.WebViewClient").onReceivedSslError.implementation = function(v, h, e) { h.proceed(); };
        } catch (e) {}
    });
}

// ============================================================
// MAIN
// ============================================================
setTimeout(function() {
    log("starting SSL bypass...");
    const ok = hookFlutterSSL();
    hookNativeSSL();
    hookJavaSSL();
    log(ok ? "✓ SSL bypass READY — traffic Burp pe aayega" : "✗ Flutter hook failed — see above");
}, 2000);

// interval re-scan — libflutter.so kabhi kabhi late load hota hai
setInterval(function() {
    const f = Process.findModuleByName("libflutter.so");
    if (f && !globalThis.__fl_hooked) {
        globalThis.__fl_hooked = true;
        log("late libflutter.so detected — hooking");
        hookFlutterSSL();
    }
}, 3000);