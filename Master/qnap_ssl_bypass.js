Java.perform(function () {
    var CertificatePinner = Java.use("okhttp3.CertificatePinner");
    console.log("[+] Bypassing OkHttp3 CertificatePinner");
    CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation = function (a, b) {
        console.log("[+] OkHTTP3 Pinning Bypassed");
        return; // Skip pin check
    };

    // TrustManager (generic)
    var TrustManagerImpl = Java.use("com.android.org.conscrypt.TrustManagerImpl");
    TrustManagerImpl.verifyChain.implementation = function (chain, authType, host, session, params, authType2) {
        console.log("[+] TrustManagerImpl Pinning Bypassed");
        return chain;
    };

    // Apache Harmony
    try {
        var OpenSSLSocketImpl = Java.use("com.android.org.conscrypt.OpenSSLSocketImpl");
        OpenSSLSocketImpl.verifyCertificateChain.implementation = function (chain, authType, host) {
            console.log("[+] OpenSSLSocketImpl Pinning Bypassed");
            return;
        };
    } catch (err) {}

    // WebView
    var WebViewClient = Java.use("android.webkit.WebViewClient");
    WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
        console.log("[+] WebView SSL Error bypass");
        handler.proceed();
    };

    console.log("[+] SSL Pinning Bypass Script Loaded!");
});
