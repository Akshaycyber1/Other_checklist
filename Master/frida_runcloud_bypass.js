// frida_runcloud_bypass.js
// Usage: frida -U -f com.runcloud.app -l frida_runcloud_bypass.js --no-pause

Java.perform(function() {
    var FORCED_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.FAKE_PAYLOAD.FAKE_SIG";

    function tryHookAsyncStorage(className) {
        try {
            var C = Java.use(className);
            // Two common overloads: getItem(String, Callback) or getItem(String)
            if (C.getItem) {
                try {
                    C.getItem.overload('java.lang.String','com.facebook.react.bridge.Callback').implementation = function(key, cb) {
                        console.log('[AsyncStorage:'+className+'] getItem key=' + key);
                        var k = String(key).toLowerCase();
                        if (k.indexOf('token') !== -1 || k.indexOf('auth') !== -1 || k.indexOf('access') !== -1 || k.indexOf('session') !== -1) {
                            try { cb.onSuccess(FORCED_TOKEN); } catch(e){}
                            return;
                        }
                        return this.getItem(key, cb);
                    };
                    console.log('[+] Hooked ' + className + ' (getItem with Callback)');
                } catch(e) {}
            }
            // some implementations expose getItemSync or getItem(String)
            try {
                C.getItem.overload('java.lang.String').implementation = function(k) {
                    console.log('[AsyncStorage:'+className+'] getItem(String) key=' + k);
                    var keyLower = String(k).toLowerCase();
                    if (keyLower.indexOf('token') !== -1 || keyLower.indexOf('auth') !== -1 || keyLower.indexOf('access') !== -1 || keyLower.indexOf('session') !== -1) {
                        return FORCED_TOKEN;
                    }
                    return this.getItem(k);
                };
                console.log('[+] Hooked ' + className + ' (getItem String)');
            } catch(e){}
        } catch(err) {
            // class not present — ignore
        }
    }

    // Try several known AsyncStorage native module class names
    var possibleClasses = [
        'com.facebook.react.modules.storage.AsyncStorageModule',
        'com.reactnativecommunity.asyncstorage.AsyncStorageModule',
        'com.reactnativecommunity.asyncstorage.RNCAsyncStorageModule',
        'com.reactnativecommunity.asyncstorage.AsyncLocalStorage', // less common
    ];

    possibleClasses.forEach(tryHookAsyncStorage);

    // ALSO hook SharedPreferences as fallback (some RN wrappers use native prefs)
    try {
        var SharedPrefs = Java.use('android.content.ContextWrapper');
        // Not overriding here — instead hook SharedPreferences.getString via PreferenceManager
        var SPClass = Java.use('android.content.Context').getSharedPreferences;
    } catch(e){}

    // Hook okhttp3 Request builder to inject Authorization header (if okhttp is used)
    try {
        var ReqBuilder = Java.use('okhttp3.Request$Builder');
        ReqBuilder.build.implementation = function() {
            try {
                // check if header already present
                this.header.overload('java.lang.String','java.lang.String').call(this, 'Authorization', 'Bearer ' + FORCED_TOKEN);
            } catch(e){}
            return this.build();
        };
        console.log('[+] Hooked okhttp Request$Builder.build to inject Authorization header');
    } catch(e) {
        console.log('[-] okhttp hook failed or not present: ' + e);
    }

    // For fetch/XHR used by RN JS, we can attempt to hook OkHttp's newCall (OkHttpClient)
    try {
        var OkHttpClient = Java.use('okhttp3.OkHttpClient');
        OkHttpClient.newCall.overload('okhttp3.Request').implementation = function(req) {
            try {
                var rb = Java.use('okhttp3.Request$Builder').$new(req);
                rb.header('Authorization', 'Bearer ' + FORCED_TOKEN);
                var newReq = rb.build();
                return this.newCall(newReq);
            } catch(e){}
            return this.newCall(req);
        };
        console.log('[+] Hooked OkHttpClient.newCall');
    } catch(e){}

    console.log('[*] frida_runcloud_bypass.js loaded — forcing token for common keys.');
});
