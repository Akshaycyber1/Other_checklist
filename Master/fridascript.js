Java.perform(function () {
    var array_list = Java.use("java.util.ArrayList");
    var SSLContext = Java.use("javax.net.ssl.SSLContext");
    var TrustManager = Java.use("javax.net.ssl.X509TrustManager");
    var X509Certificate = Java.use("java.security.cert.X509Certificate");

    var TrustManagerImpl = Java.registerClass({
        name: 'com.example.TrustManagerImpl',
        implements: [TrustManager],
        methods: {
            checkClientTrusted: function (chain, authType) {},
            checkServerTrusted: function (chain, authType) {},
            getAcceptedIssuers: function () { return []; }
        }
    });

    var TrustManagers = [TrustManagerImpl.$new()];

    var SSLContext_init = SSLContext.init.overload(
        '[Ljavax.net.ssl.KeyManager;',
        '[Ljavax.net.ssl.TrustManager;',
        'java.security.SecureRandom'
    );

    SSLContext_init.implementation = function (keyManager, trustManager, secureRandom) {
        console.log("Bypassing SSL Pinning...");
        SSLContext_init.call(this, keyManager, TrustManagers, secureRandom);
    };
});
