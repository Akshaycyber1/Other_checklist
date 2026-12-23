// hubstaff_frida_bypass.js
Java.perform(function() {
    console.log("[*] Hubstaff SSL Bypass Active");
    
    // SSL TrustManager bypass
    try {
        var X509TrustManager = Java.use('javax.net.ssl.X509TrustManager');
        var SSLContext = Java.use('javax.net.ssl.SSLContext');
        
        var TrustAll = Java.registerClass({
            name: 'com.hubstaff.TrustAll',
            implements: [X509TrustManager],
            methods: {
                checkClientTrusted: function() {},
                checkServerTrusted: function() {},
                getAcceptedIssuers: function() { return []; }
            }
        });
        
        var context = SSLContext.getInstance("TLS");
        context.init(null, [TrustAll.$new()], null);
        SSLContext.setDefault(context);
        console.log("[✓] SSL Bypass active");
    } catch(e) {}
    
    // OkHttp bypass
    try {
        var CertificatePinner = Java.use('okhttp3.CertificatePinner');
        if (CertificatePinner.check) {
            CertificatePinner.check.implementation = function() {
                console.log("[✓] Certificate pinning bypassed");
                return;
            };
        }
    } catch(e) {}
    
    // Block app exit
    try {
        var System = Java.use('java.lang.System');
        System.exit.implementation = function(code) {
            console.log("[✓] Blocked exit");
            return;
        };
    } catch(e) {}
    
    console.log("[✓] Ready! Now perform signup in Hubstaff");
});

setInterval(function() {}, 1000);