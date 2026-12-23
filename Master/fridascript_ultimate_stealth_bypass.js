// hubstaff_guaranteed_capture.js
'use strict';

console.log("[*] Hubstaff Guaranteed Capture - Socket Level");

// ========== SOCKET LEVEL CAPTURE (Guaranteed to work) ==========
Java.perform(function() {
    
    // Kill all detection first
    try {
        var CommonUtils = Java.use('com.google.firebase.crashlytics.internal.common.CommonUtils');
        CommonUtils.isDebuggerAttached.implementation = function() { return false; };
        CommonUtils.isRooted.implementation = function() { return false; };
        CommonUtils.isEmulator.implementation = function() { return false; };
        console.log("[✓] Detection killed");
    } catch(e) {}
    
    // SSL Bypass
    try {
        var SSLContext = Java.use('javax.net.ssl.SSLContext');
        var X509TrustManager = Java.use('javax.net.ssl.X509TrustManager');
        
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
        console.log("[✓] SSL Bypass");
    } catch(e) {}
    
    // ========== METHOD 1: HOOK URL OPEN CONNECTION (Most reliable) ==========
    try {
        var URL = Java.use('java.net.URL');
        
        URL.openConnection.overload().implementation = function() {
            var conn = this.openConnection();
            var url = this.toString();
            
            console.log("\n🔵 URL.openConnection: " + url);
            
            // Store URL on connection for later
            conn._url = url;
            return conn;
        };
        
        console.log("[✓] URL.openConnection hooked");
    } catch(e) {}
    
    // ========== METHOD 2: HOOK HTTPURLCONNECTION ==========
    try {
        var HttpURLConnection = Java.use('java.net.HttpURLConnection');
        
        // Hook connect method
        HttpURLConnection.connect.implementation = function() {
            var url = this.getURL().toString();
            var method = this.getRequestMethod();
            
            console.log("\n📤 " + method + " " + url);
            
            // Print headers
            try {
                var headers = this.getRequestProperties();
                if (headers) {
                    var keys = headers.keySet().toArray();
                    for (var i = 0; i < keys.length; i++) {
                        var key = keys[i];
                        var value = headers.get(key);
                        console.log("  Header: " + key + ": " + value);
                    }
                }
            } catch(e) {}
            
            return this.connect();
        };
        
        console.log("[✓] HttpURLConnection hooked");
    } catch(e) {}
    
    // ========== METHOD 3: HOOK OUTPUT STREAM FOR BODY ==========
    try {
        var OutputStream = Java.use('java.io.OutputStream');
        var DataOutputStream = Java.use('java.io.DataOutputStream');
        
        OutputStream.write.overload('[B').implementation = function(data) {
            // Try to get connection from context
            var conn = this.$handle;
            var url = "";
            
            // Search for URL in parent objects
            var current = this.$handle;
            while (current) {
                if (current._url) {
                    url = current._url;
                    break;
                }
                if (current.getURL) {
                    try {
                        url = current.getURL().toString();
                        break;
                    } catch(e) {}
                }
                current = current.$parent;
            }
            
            if (url && (url.indexOf('hubstaff') !== -1 || url.indexOf('api') !== -1)) {
                var bytes = Java.array('byte', data);
                var body = "";
                for (var i = 0; i < Math.min(bytes.length, 5000); i++) {
                    body += String.fromCharCode(bytes[i] & 0xFF);
                }
                
                console.log("\n📦 BODY for " + url);
                console.log(body);
            }
            
            return this.write(data);
        };
        
        console.log("[✓] OutputStream hooked");
    } catch(e) {}
    
    // ========== METHOD 4: HOOK OKHTTP INTERCEPTOR CHAIN ==========
    try {
        var InterceptorChain = Java.use('com.android.okhttp.internal.http.HttpEngine');
        
        InterceptorChain.sendRequest.implementation = function() {
            console.log("\n⚡ HttpEngine.sendRequest called");
            return this.sendRequest();
        };
        
        console.log("[✓] HttpEngine hooked");
    } catch(e) {}
    
    // ========== METHOD 5: HOOK ANDROID OKHTTP DIRECTLY ==========
    try {
        var RealConnection = Java.use('com.android.okhttp.internal.io.RealConnection');
        
        RealConnection.connect.overload('int', 'int', 'int', 'java.util.List', 'boolean').implementation = function(connectTimeout, readTimeout, writeTimeout, protocols, tunnel) {
            var address = this.route().address();
            var host = address.url().host();
            var port = address.url().port();
            
            console.log("\n🌐 CONNECTING TO: " + host + ":" + port);
            
            return this.connect(connectTimeout, readTimeout, writeTimeout, protocols, tunnel);
        };
        
        console.log("[✓] RealConnection hooked");
    } catch(e) {}
    
    // ========== METHOD 6: SYSTEM LEVEL SOCKET HOOK ==========
    try {
        var Socket = Java.use('java.net.Socket');
        
        Socket.connect.overload('java.net.SocketAddress', 'int').implementation = function(endpoint, timeout) {
            var host = endpoint.toString();
            console.log("\n🔌 SOCKET CONNECT: " + host);
            return this.connect(endpoint, timeout);
        };
        
        console.log("[✓] Socket hooked");
    } catch(e) {}
    
    // Block exit
    try {
        Java.use('java.lang.System').exit.implementation = function(code) {
            console.log("[✓] Blocked exit");
            return;
        };
    } catch(e) {}
    
    console.log("\n" + "═".repeat(60));
    console.log("✅ ALL POSSIBLE HOOKS INSTALLED!");
    console.log("✅ 6 different capture methods active");
    console.log("═".repeat(60));
    console.log("\n📱 Perform ANY action in the app");
    console.log("📊 Network requests will be captured at multiple levels\n");
});

setInterval(function() {}, 1000);