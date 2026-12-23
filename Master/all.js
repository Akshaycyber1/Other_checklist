Java.perform(function () {
    console.log("[+] Universal SSL Pinning Bypass Loaded");

    // --- OkHttp3 ---
    try {
        var CertificatePinner = Java.use("okhttp3.CertificatePinner");
        CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation = function (host, pins) {
            console.log("[+] OkHttp3 CertificatePinner bypassed for: " + host);
            return;
        };
    } catch (e) {}

    // --- TrustManagerImpl (Android < 12) ---
    try {
        var TrustManagerImpl = Java.use("com.android.org.conscrypt.TrustManagerImpl");
        TrustManagerImpl.verifyChain.implementation = function (chain, authType, host, session, params, authType2) {
            console.log("[+] TrustManagerImpl bypassed");
            return chain;
        };
    } catch (e) {}

    // --- X509TrustManager (generic) ---
    try {
        var X509TrustManager = Java.use("javax.net.ssl.X509TrustManager");
        var TrustManager = Java.use("javax.net.ssl.TrustManager");

        var TrustManagers = Java.use("[Ljavax.net.ssl.TrustManager;");
        var SSLContext = Java.use("javax.net.ssl.SSLContext");

        var DummyTrustManager = Java.registerClass({
            name: "org.frida.DummyTrustManager",
            implements: [X509TrustManager],
            methods: {
                checkClientTrusted: function () {},
                checkServerTrusted: function () {},
                getAcceptedIssuers: function () { return []; }
            }
        });

        var tm = [DummyTrustManager.$new()];
        var SSLContext_init = SSLContext.getInstance("TLS");
        SSLContext_init.init(null, tm, null);
        SSLContext_setDefault = SSLContext.setDefault(SSLContext_init);

        console.log("[+] X509TrustManager global bypass installed");
    } catch (e) {}

    // --- HttpsURLConnection ---
    try {
        var HttpsURLConnection = Java.use("javax.net.ssl.HttpsURLConnection");
        HttpsURLConnection.setDefaultHostnameVerifier.implementation = function () {
            console.log("[+] HostnameVerifier bypassed");
        };
    } catch (e) {}

    // --- WebView SSL error bypass ---
    try {
        var WebViewClient = Java.use("android.webkit.WebViewClient");
        WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
            console.log("[+] WebView SSL Error bypassed");
            handler.proceed();
        };
    } catch (e) {}

    // --- Conscrypt Socket ---
    try {
        var OpenSSLSocketImpl = Java.use("com.android.org.conscrypt.OpenSSLSocketImpl");
        OpenSSLSocketImpl.verifyCertificateChain.implementation = function () {
            console.log("[+] OpenSSL Conscrypt bypassed");
        };
    } catch (e) {}

    console.log("[+] SSL Pinning Bypass Successfully Active on ALL Apps");
});
