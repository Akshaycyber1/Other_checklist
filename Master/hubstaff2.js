'use strict';

function log(m) { console.log('[BYPASS] ' + m); }

Java.perform(function () {

    log('Init');

    /* =========================
       1) ROOT DETECTION BYPASS
    ========================== */

    // Hide common root files
    try {
        var File = Java.use('java.io.File');
        File.exists.implementation = function () {
            var p = this.getAbsolutePath();
            if (p && (p.indexOf('/su') !== -1 || p.indexOf('busybox') !== -1)) {
                log('Hide file: ' + p);
                return false;
            }
            return this.exists();
        };
    } catch (e) {}

    // Block "which su" / "su" exec
    try {
        var Runtime = Java.use('java.lang.Runtime');
        Runtime.exec.overload('[Ljava.lang.String;').implementation = function (cmd) {
            var s = cmd ? cmd.toString() : '';
            if (s.indexOf('su') !== -1 || s.indexOf('which') !== -1) {
                log('Block exec: ' + s);
                throw new Error('blocked');
            }
            return this.exec(cmd);
        };
    } catch (e) {}

    // Hide root apps
    try {
        var PM = Java.use('android.app.ApplicationPackageManager');
        PM.getPackageInfo.overload('java.lang.String', 'int').implementation = function (pkg, flags) {
            if (pkg && (pkg.indexOf('superuser') !== -1 || pkg.indexOf('root') !== -1)) {
                log('Hide package: ' + pkg);
                throw new Error('not found');
            }
            return this.getPackageInfo(pkg, flags);
        };
    } catch (e) {}

    // Anti-debug
    try {
        var Debug = Java.use('android.os.Debug');
        Debug.isDebuggerConnected.implementation = function () { return false; };
    } catch (e) {}

    /* =========================
       2) SSL PINNING BYPASS (JAVA)
    ========================== */

    // TrustManager (global)
    try {
        var X509TM = Java.use('javax.net.ssl.X509TrustManager');
        var SSLContext = Java.use('javax.net.ssl.SSLContext');

        var TM = Java.registerClass({
            name: 'org.frida.TM',
            implements: [X509TM],
            methods: {
                checkClientTrusted: function () {},
                checkServerTrusted: function () {},
                getAcceptedIssuers: function () { return []; }
            }
        });

        var init = SSLContext.init.overload(
            '[Ljavax.net.ssl.KeyManager;',
            '[Ljavax.net.ssl.TrustManager;',
            'java.security.SecureRandom'
        );

        init.implementation = function (km, tm, sr) {
            log('SSLContext.init bypass');
            return init.call(this, km, [TM.$new()], sr);
        };
    } catch (e) {}

    // Android Conscrypt
    try {
        var TMI = Java.use('com.android.org.conscrypt.TrustManagerImpl');
        TMI.verifyChain.implementation = function (chain) {
            log('TrustManagerImpl bypass');
            return chain;
        };
    } catch (e) {}

    // Hostname verifier
    try {
        var Https = Java.use('javax.net.ssl.HttpsURLConnection');
        Https.setDefaultHostnameVerifier.implementation = function () {
            log('HostnameVerifier bypass');
            return;
        };
    } catch (e) {}

    // WebView
    try {
        var WVC = Java.use('android.webkit.WebViewClient');
        WVC.onReceivedSslError.implementation = function (v, h) {
            log('WebView bypass');
            h.proceed();
        };
    } catch (e) {}

});


/* =========================
   3) SAFE NATIVE HOOKS
========================= */

setTimeout(function () {
    try {
        log('Native hooks start');

        var targets = [
            'SSL_get_verify_result',
            'X509_verify_cert'
        ];

        targets.forEach(function (name) {
            var addr = Module.findExportByName(null, name);
            if (addr) {
                log('Hook: ' + name);
                Interceptor.attach(addr, {
                    onLeave: function (retval) {
                        log('Bypass native: ' + name);
                        retval.replace(0);
                    }
                });
            }
        });

    } catch (e) {
        log('Native error: ' + e);
    }
}, 1500);

log('Loaded');