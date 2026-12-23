// fridascript_advanced.js
'use strict';

function log(s) { console.log('[frida-adv] ' + s); }

//
// --- Java-level bypass (same as earlier universal script, but kept compact) ---
//
Java.perform(function () {
    log('Java: starting bypass');

    try {
        var CP = Java.use('okhttp3.CertificatePinner');
        CP.check.overload('java.lang.String', 'java.util.List').implementation = function (host, pins) {
            log('OkHttp3 CertificatePinner bypass for ' + host);
            return;
        };
    } catch (e) {}

    try {
        var TrustManagerImpl = Java.use('com.android.org.conscrypt.TrustManagerImpl');
        TrustManagerImpl.verifyChain.implementation = function (chain, authType, host, session, params, authType2) {
            log('TrustManagerImpl.verifyChain bypassed');
            return chain;
        };
    } catch (e) {}

    try {
        var WebViewClient = Java.use('android.webkit.WebViewClient');
        WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
            log('WebView.onReceivedSslError -> proceeding');
            handler.proceed();
        };
    } catch (e) {}

    try {
        var X509TrustManager = Java.use('javax.net.ssl.X509TrustManager');
        var SSLContext = Java.use('javax.net.ssl.SSLContext');

        var DummyTrustManager = Java.registerClass({
            name: 'org.frida.DummyTrustManager',
            implements: [X509TrustManager],
            methods: {
                checkClientTrusted: function () {},
                checkServerTrusted: function () {},
                getAcceptedIssuers: function () { return []; }
            }
        });

        var tm = [DummyTrustManager.$new()];
        var ctx = SSLContext.getInstance('TLS');
        ctx.init(null, tm, null);
        SSLContext.setDefault(ctx);
        log('Global X509TrustManager replaced');
    } catch (e) {}

    log('Java-level hooks installed');
});

//
// --- Native-level bypass (Interceptor / NativeCallback) ---
//
if (typeof Process !== 'undefined') {
    try {
        log('Native: scanning for common SSL verify exports');

        // Helper to safe replace an exported symbol with a callback returning a constant
        function replaceWithReturnZero(symName, retType, argTypes) {
            try {
                var addr = Module.findExportByName(null, symName);
                if (addr) {
                    log('Native: replacing ' + symName + ' @ ' + addr);
                    var cb = new NativeCallback(function () {
                        // always return success / OK
                        log('Native: ' + symName + ' called -> forced success');
                        // return 0 for int (X509_V_OK / SSL_VERIFY_OK) or 1 for boolean true depending on function
                        if (retType === 'int') return 0;
                        if (retType === 'bool') return 1;
                        return 0;
                    }, retType, argTypes || ['pointer']);
                    Interceptor.replace(addr, cb);
                } else {
                    //log('Native: ' + symName + ' not found');
                }
            } catch (e) {
                // ignore
            }
        }

        // Common functions to override (signatures may vary by library/arch)
        replaceWithReturnZero('SSL_get_verify_result', 'int', ['pointer']);
        replaceWithReturnZero('X509_verify_cert', 'int', ['pointer']);
        replaceWithReturnZero('X509_verify', 'int', ['pointer', 'pointer']);
        replaceWithReturnZero('ssl_verify_cert_chain', 'int', ['pointer']);
        replaceWithReturnZero('ssl_verify_certificate', 'int', ['pointer']);
        replaceWithReturnZero('SSL_CTX_set_cert_verify_callback', 'pointer', ['pointer','pointer','pointer']); // safe attempt
        replaceWithReturnZero('SSL_connect', 'int', ['pointer']); // force return success (may break some flows)

        // A more aggressive approach: hook anything containing 'verify' in exported names
        var modList = Process.enumerateModulesSync();
        modList.forEach(function (m) {
            try {
                var exps = m.enumerateExportsSync();
                exps.forEach(function (exp) {
                    if (exp.name && exp.name.toLowerCase().indexOf('verify') !== -1) {
                        try {
                            // attempt to replace with a callback that returns success if signature likely int(pointer)
                            var addr = exp.address;
                            var cb = new NativeCallback(function () {
                                log('Aggressive hook: ' + exp.name + ' -> forced');
                                return 0;
                            }, 'int', ['pointer']);
                            Interceptor.replace(addr, cb);
                            log('Aggressive: replaced ' + exp.name + ' in ' + m.name);
                        } catch (ee) {
                            // replacement may fail due to signature mismatch; ignore
                        }
                    }
                });
            } catch (ee) {}
        });

        log('Native-level hooks attempted (some may not be present on target).');
    } catch (err) {
        log('Native hook setup failed: ' + err);
    }
}

log('fridascript_advanced loaded');
