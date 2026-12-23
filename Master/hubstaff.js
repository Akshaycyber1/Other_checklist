'use strict';

function log(msg) {
    console.log('[SSL-BYPASS] ' + msg);
}

Java.perform(function () {

    log('Starting SSL Pinning Bypass...');

    /* =======================
       1. TrustManager (GLOBAL BYPASS)
    ======================= */
    try {
        var X509TrustManager = Java.use('javax.net.ssl.X509TrustManager');
        var SSLContext = Java.use('javax.net.ssl.SSLContext');

        var TrustManager = Java.registerClass({
            name: 'org.frida.TrustManager',
            implements: [X509TrustManager],
            methods: {
                checkClientTrusted: function () {},
                checkServerTrusted: function () {},
                getAcceptedIssuers: function () { return []; }
            }
        });

        var TrustManagers = [TrustManager.$new()];
        var SSLContext_init = SSLContext.init.overload(
            '[Ljavax.net.ssl.KeyManager;',
            '[Ljavax.net.ssl.TrustManager;',
            'java.security.SecureRandom'
        );

        SSLContext_init.implementation = function (km, tm, sr) {
            log('SSLContext.init bypassed');
            SSLContext_init.call(this, km, TrustManagers, sr);
        };

    } catch (e) {
        log('TrustManager error: ' + e);
    }

    /* =======================
       2. OkHttp3/4 Bypass
    ======================= */
    try {
        var CertificatePinner = Java.use('okhttp3.CertificatePinner');

        CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation = function (host, pins) {
            log('OkHttp bypass: ' + host);
            return;
        };

        CertificatePinner.check.overload('java.lang.String', 'java.security.cert.Certificate').implementation = function () {
            return;
        };

    } catch (e) {
        log('OkHttp not found');
    }

    /* =======================
       3. Hostname Verifier
    ======================= */
    try {
        var HostnameVerifier = Java.use('javax.net.ssl.HostnameVerifier');

        var HttpsURLConnection = Java.use('javax.net.ssl.HttpsURLConnection');

        HttpsURLConnection.setDefaultHostnameVerifier.implementation = function (verifier) {
            log('HostnameVerifier bypass');
            return;
        };

    } catch (e) {}

    /* =======================
       4. WebView SSL Bypass
    ======================= */
    try {
        var WebViewClient = Java.use('android.webkit.WebViewClient');

        WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
            log('WebView SSL bypass');
            handler.proceed();
        };

    } catch (e) {}

    /* =======================
       5. TrustManagerImpl (Android 7+)
    ======================= */
    try {
        var TrustManagerImpl = Java.use('com.android.org.conscrypt.TrustManagerImpl');

        TrustManagerImpl.verifyChain.implementation = function (chain, authType, host, session, params, authType2) {
            log('TrustManagerImpl bypass');
            return chain;
        };

    } catch (e) {}

});



/* =======================
   6. Native Layer Bypass
======================= */

setTimeout(function () {
    try {

        log('Starting Native Hooks...');

        function hook(name) {
            var addr = Module.findExportByName(null, name);
            if (addr) {
                Interceptor.replace(addr, new NativeCallback(function () {
                    log('Bypassed: ' + name);
                    return 0;
                }, 'int', ['pointer']));
            }
        }

        hook('SSL_get_verify_result');
        hook('X509_verify_cert');
        hook('SSL_connect');
        hook('SSL_set_custom_verify');

    } catch (e) {
        log('Native error: ' + e);
    }
}, 0);

log('Script Loaded ✔');