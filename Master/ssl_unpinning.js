Java.perform(function () {
    console.log("[*] Starting SSL pinning bypass");

    // 1) Trust all X509 certificates
    try {
        var X509TrustManager = Java.use("javax.net.ssl.X509TrustManager");
        var SSLContext = Java.use("javax.net.ssl.SSLContext");

        var TrustManager = Java.registerClass({
            name: "com.example.TrustAllManager",
            implements: [X509TrustManager],
            methods: {
                checkClientTrusted: function (chain, authType) {},
                checkServerTrusted: function (chain, authType) {},
                getAcceptedIssuers: function () { return []; }
            }
        });

        var TrustManagers = [TrustManager.$new()];
        var SSLContextInit = SSLContext.init.overload(
            "[Ljavax.net.ssl.KeyManager;",
            "[Ljavax.net.ssl.TrustManager;",
            "java.security.SecureRandom"
        );

        SSLContextInit.implementation = function (km, tm, sr) {
            console.log("[+] SSLContext.init() hooked – installing custom TrustManager");
            SSLContextInit.call(this, null, TrustManagers, null);
        };
    } catch (e) {
        console.log("[-] X509TrustManager hook failed: " + e);
    }

    // 2) HostnameVerifier bypass
    try {
        var HostnameVerifier = Java.use("javax.net.ssl.HostnameVerifier");
        HostnameVerifier.verify.implementation = function (hostname, session) {
            console.log("[+] HostnameVerifier.verify() bypassed for: " + hostname);
            return true;
        };
    } catch (e) {
        console.log("[-] HostnameVerifier hook failed: " + e);
    }

    // 3) OkHttp3 CertificatePinner bypass
    try {
        var CertificatePinner = Java.use("okhttp3.CertificatePinner");
        CertificatePinner.check.overload("java.lang.String", "java.util.List").implementation = function (host, certs) {
            console.log("[+] OkHttp3 CertificatePinner.check() bypassed for: " + host);
            return;
        };
    } catch (e) {
        console.log("[-] OkHttp3 CertificatePinner not found: " + e);
    }

    // 4) Legacy HttpsURLConnection / WebView SSL error bypass
    try {
        var WebViewClient = Java.use("android.webkit.WebViewClient");
        WebViewClient.onReceivedSslError.overload(
            "android.webkit.WebView",
            "android.webkit.SslErrorHandler",
            "android.net.http.SslError"
        ).implementation = function (view, handler, error) {
            console.log("[+] WebViewClient.onReceivedSslError() bypassed");
            handler.proceed();
        };
    } catch (e) {
        console.log("[-] WebViewClient hook failed: " + e);
    }

    console.log("[*] SSL pinning bypass script injected");
});
