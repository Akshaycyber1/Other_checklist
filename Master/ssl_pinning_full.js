Java.perform(function () {
    var X509TrustManager = Java.use("javax.net.ssl.X509TrustManager");
    var SSLContext = Java.use("javax.net.ssl.SSLContext");

    var TrustManager = Java.registerClass({
        name: "org.anti.trust.AntiTrustManager",
        implements: [X509TrustManager],
        methods: {
            checkClientTrusted: function (chain, authType) {},
            checkServerTrusted: function (chain, authType) {},
            getAcceptedIssuers: function () { return []; }
        }
    });

    var TrustManagers = [TrustManager.$new()];
    var SSLContext_init = SSLContext.init.overload(
        "[Ljavax.net.ssl.KeyManager;",
        "[Ljavax.net.ssl.TrustManager;",
        "java.security.SecureRandom"
    );

    SSLContext_init.implementation = function (keyManager, trustManager, secureRandom) {
        console.log("[+] Bypassing SSL Pinning");
        SSLContext_init.call(this, keyManager, TrustManagers, secureRandom);
    };

    try {
        var OkHttpClient = Java.use("okhttp3.CertificatePinner");
        OkHttpClient.check.overload("java.lang.String", "java.util.List").implementation = function (str, list) {
            console.log("[+] OkHTTP CertificatePinner Bypass => " + str);
            return;
        };
    } catch (err) {
        console.log("[-] OkHTTP not found => " + err);
    }

    try {
        var HostnameVerifier = Java.use("javax.net.ssl.HostnameVerifier");
        HostnameVerifier.verify.implementation = function (hostname, session) {
            console.log("[+] HostnameVerifier Bypass => " + hostname);
            return true;
        };
    } catch (err) {
        console.log("[-] HostnameVerifier not found => " + err);
    }

});
