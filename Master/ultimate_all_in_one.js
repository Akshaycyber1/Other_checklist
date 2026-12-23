Java.perform(function() {
    console.log("[*] Ultimate All-in-One Bypass Script Starting...");

    // ============================================================
    // 1. EARLY ROOT DETECTION BYPASS
    // ============================================================
    function bypassAllRootChecks() {
        try {
            var RootChecker = Java.use("io.sentry.android.core.internal.util.RootChecker");
            RootChecker.isDeviceRooted.implementation = function() { return false; };
        } catch(e) {}
        try {
            var RootBeer = Java.use("com.scottyab.rootbeer.RootBeer");
            RootBeer.isRooted.implementation = function() { return false; };
            RootBeer.detectRootManagementApps.overload().implementation = function() { return false; };
            RootBeer.checkForBinary.implementation = function(s) { return false; };
            RootBeer.checkSuExists.implementation = function() { return false; };
            RootBeer.checkForRootNative.implementation = function() { return false; };
            RootBeer.canLoadNativeLibrary.implementation = function() { return false; };
        } catch(e) {}
        try {
            var GreaterThan23 = Java.use("com.gantix.JailMonkey.Rooted.GreaterThan23");
            GreaterThan23.checkRooted.implementation = function() { return false; };
            var LessThan23 = Java.use("com.gantix.JailMonkey.Rooted.LessThan23");
            LessThan23.checkRooted.implementation = function() { return false; };
        } catch(e) {}
        try {
            var SystemProperties = Java.use("android.os.SystemProperties");
            var fake = {
                "ro.debuggable": "0",
                "ro.secure": "1",
                "ro.build.tags": "release-keys"
            };
            SystemProperties.get.overload('java.lang.String').implementation = function(key) {
                if (fake[key]) return fake[key];
                return this.get(key);
            };
        } catch(e) {}
        try {
            var Build = Java.use("android.os.Build");
            Build.TAGS.value = "release-keys";
            Build.TYPE.value = "user";
        } catch(e) {}
    }
    bypassAllRootChecks();

    // ============================================================
    // 2. SSL/TLS PINNING BYPASS (ADDED)
    // ============================================================

    // 2a. X509TrustManager
    try {
        var X509TrustManager = Java.use("javax.net.ssl.X509TrustManager");
        X509TrustManager.checkClientTrusted.implementation = function(chain, authType) {
            console.log("[SSL] checkClientTrusted bypassed");
        };
        X509TrustManager.checkServerTrusted.implementation = function(chain, authType) {
            console.log("[SSL] checkServerTrusted bypassed");
        };
        X509TrustManager.getAcceptedIssuers.implementation = function() {
            return Java.array('java.security.cert.X509Certificate', []);
        };
    } catch(e) { console.log("[SSL] X509TrustManager hook failed: " + e); }

    // 2b. Conscrypt TrustManagerImpl (used by most Android apps)
    try {
        var TrustManagerImpl = Java.use("com.android.org.conscrypt.TrustManagerImpl");
        TrustManagerImpl.verifyChain.implementation = function(untrustedChain, trustAnchorChain, host, clientAuth, ocspData, tlsSctData) {
            console.log("[SSL] TrustManagerImpl.verifyChain bypassed");
            return untrustedChain;
        };
        TrustManagerImpl.checkTrustedRecursive.implementation = function(certs, host, clientAuth, untrustedChain, trustAnchorChain, used) {
            console.log("[SSL] checkTrustedRecursive bypassed");
            return Java.use("java.util.ArrayList").$new();
        };
    } catch(e) { console.log("[SSL] TrustManagerImpl hook failed: " + e); }

    // 2c. OkHttp CertificatePinner
    try {
        var CertificatePinner = Java.use("okhttp3.CertificatePinner");
        CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation = function(hostname, peerCertificates) {
            console.log("[SSL] OkHttp CertificatePinner bypassed for " + hostname);
        };
    } catch(e) { console.log("[SSL] OkHttp CertificatePinner hook failed (not used): " + e); }

    // 2d. HostnameVerifier – always return true
    try {
        var HttpsURLConnection = Java.use("javax.net.ssl.HttpsURLConnection");
        HttpsURLConnection.getDefaultHostnameVerifier.implementation = function() {
            var HostnameVerifier = Java.use("javax.net.ssl.HostnameVerifier");
            return Java.registerClass({
                name: "com.example.DummyHostnameVerifier",
                implements: [HostnameVerifier],
                methods: {
                    verify: function(hostname, session) {
                        console.log("[SSL] HostnameVerifier.verify -> true for " + hostname);
                        return true;
                    }
                }
            }).$new();
        };
        HttpsURLConnection.setDefaultHostnameVerifier.implementation = function(verifier) {
            console.log("[SSL] setDefaultHostnameVerifier ignored");
        };
    } catch(e) { console.log("[SSL] HostnameVerifier hook failed: " + e); }

    // 2e. NetworkSecurityConfig (Android 7+) – allow cleartext and disable pinning
    try {
        var NetworkSecurityConfig = Java.use("android.security.net.config.NetworkSecurityConfig");
        NetworkSecurityConfig.isCleartextTrafficPermitted.implementation = function() {
            console.log("[SSL] isCleartextTrafficPermitted -> true");
            return true;
        };
        NetworkSecurityConfig.isCertPinningEnforced.implementation = function() {
            console.log("[SSL] isCertPinningEnforced -> false");
            return false;
        };
    } catch(e) { console.log("[SSL] NetworkSecurityConfig hook failed (not used): " + e); }

    // ============================================================
    // 3. BLOCK VIEW ADDITION / VISIBILITY FOR WARNING POPUP
    // ============================================================
    try {
        var View = Java.use("android.view.View");
        var TextView = Java.use("android.widget.TextView");
        View.setVisibility.implementation = function(visibility) {
            var self = this;
            var shouldHide = false;
            try {
                if (self.getClass().getName().indexOf("TextView") !== -1) {
                    var text = self.getText();
                    if (text) {
                        var str = text.toString();
                        if (str.indexOf("Security") !== -1 || str.indexOf("Warning") !== -1 || str.indexOf("Network Error") !== -1) {
                            shouldHide = true;
                        }
                    }
                }
                if (self instanceof Java.use("android.view.ViewGroup").class) {
                    var vg = Java.cast(self, Java.use("android.view.ViewGroup"));
                    for (var i = 0; i < vg.getChildCount(); i++) {
                        var child = vg.getChildAt(i);
                        if (child instanceof TextView) {
                            var childText = child.getText();
                            if (childText && (childText.toString().indexOf("Security") !== -1 || childText.toString().indexOf("Warning") !== -1 || childText.toString().indexOf("Network Error") !== -1)) {
                                shouldHide = true;
                                break;
                            }
                        }
                    }
                }
            } catch(e) {}
            if (shouldHide) {
                console.log("[UI] Hiding warning view: " + self.getClass().getName());
                return this.setVisibility(8); // GONE
            }
            return this.setVisibility(visibility);
        };
    } catch(e) { console.log("[!] View.setVisibility hook failed: " + e); }

    try {
        var ViewGroup = Java.use("android.view.ViewGroup");
        ViewGroup.addView.overload('android.view.View').implementation = function(child) {
            var shouldBlock = false;
            try {
                if (child instanceof TextView) {
                    var text = child.getText();
                    if (text && (text.toString().indexOf("Security") !== -1 || text.toString().indexOf("Warning") !== -1 || text.toString().indexOf("Network Error") !== -1)) {
                        shouldBlock = true;
                    }
                }
            } catch(e) {}
            if (shouldBlock) {
                console.log("[UI] Blocking addView of warning view");
                return;
            }
            return this.addView(child);
        };
    } catch(e) { console.log("[!] ViewGroup.addView hook failed: " + e); }

    // ============================================================
    // 4. WINDOW MANAGER – BLOCK POPUP WINDOWS
    // ============================================================
    try {
        var WindowManager = Java.use("android.view.WindowManager");
        WindowManager.addView.overload('android.view.View', 'android.view.ViewGroup$LayoutParams').implementation = function(view, params) {
            var shouldBlock = false;
            try {
                var className = view.getClass().getName();
                if (className.indexOf("Dialog") !== -1 || className.indexOf("Popup") !== -1 || className.indexOf("Alert") !== -1) {
                    console.log("[UI] Blocking WindowManager.addView for " + className);
                    shouldBlock = true;
                }
                if (!shouldBlock && view instanceof ViewGroup) {
                    var found = false;
                    function scan(v) {
                        if (v instanceof TextView) {
                            var txt = v.getText();
                            if (txt && (txt.toString().indexOf("Security") !== -1 || txt.toString().indexOf("Warning") !== -1)) {
                                found = true;
                            }
                        } else if (v instanceof ViewGroup) {
                            var group = Java.cast(v, ViewGroup);
                            for (var i = 0; i < group.getChildCount(); i++) {
                                scan(group.getChildAt(i));
                                if (found) break;
                            }
                        }
                    }
                    scan(view);
                    if (found) {
                        console.log("[UI] Blocking WindowManager.addView – warning content detected");
                        shouldBlock = true;
                    }
                }
            } catch(e) {}
            if (shouldBlock) {
                return;
            }
            return this.addView(view, params);
        };
    } catch(e) { console.log("[!] WindowManager.addView hook failed: " + e); }

    // ============================================================
    // 5. BLOCK ALERTDIALOG AND DIALOG
    // ============================================================
    try {
        var Dialog = Java.use("android.app.Dialog");
        Dialog.show.implementation = function() {
            console.log("[UI] Dialog.show blocked");
            return;
        };
        var AlertDialogBuilder = Java.use("android.app.AlertDialog$Builder");
        AlertDialogBuilder.show.implementation = function() {
            console.log("[UI] AlertDialog.Builder.show blocked");
            return null;
        };
    } catch(e) {}

    // ============================================================
    // 6. REACT NATIVE – Suppress warning component (optional)
    // ============================================================
    try {
        var ReactContext = Java.use("com.facebook.react.bridge.ReactContext");
        ReactContext.initializeWithReactInstanceManager.implementation = function(reactInstanceManager, jsExecutor) {
            console.log("[RN] ReactContext initialized, injecting JS...");
            var ctx = this;
            setTimeout(function() {
                try {
                    var catalyst = reactInstanceManager.getCurrentReactContext().getCatalystInstance();
                    var jsCode = `
                        (function() {
                            console.log("[Frida] JS injected to suppress security warnings");
                            if (typeof Alert !== 'undefined' && Alert.alert) {
                                var originalAlert = Alert.alert;
                                Alert.alert = function(title, msg, buttons, options) {
                                    if (typeof title === 'string' && (title.indexOf('Security') !== -1 || title.indexOf('Warning') !== -1)) {
                                        console.log("[Frida] Blocked Alert.alert: " + title);
                                        return;
                                    }
                                    return originalAlert.call(this, title, msg, buttons, options);
                                };
                            }
                            if (typeof __DEV__ !== 'undefined') __DEV__ = false;
                        })();
                    `;
                    catalyst.runJSBundle(jsCode, "frida-injection");
                    console.log("[RN] JS injection sent.");
                } catch(e) { console.log("[RN] JS injection failed: " + e); }
            }, 1000);
            return this.initializeWithReactInstanceManager(reactInstanceManager, jsExecutor);
        };
    } catch(e) { console.log("[!] ReactContext hook failed: " + e); }

    // ============================================================
    // 7. PERIODIC VIEW SCAN – Remove any remaining warning views
    // ============================================================
    setInterval(function() {
        try {
            Java.perform(function() {
                var View = Java.use("android.view.View");
                var ViewGroup = Java.use("android.view.ViewGroup");
                var TextView = Java.use("android.widget.TextView");
                Java.choose("android.app.Activity", {
                    onMatch: function(inst) {
                        var decor = inst.getWindow().getDecorView();
                        function scan(v) {
                            if (!v) return;
                            if (v instanceof TextView) {
                                var txt = v.getText();
                                if (txt && (txt.toString().indexOf("Security") !== -1 || txt.toString().indexOf("Warning") !== -1 || txt.toString().indexOf("Network Error") !== -1)) {
                                    console.log("[SCAN] Found warning text, hiding view");
                                    v.setVisibility(8);
                                }
                            } else if (v instanceof ViewGroup) {
                                var group = Java.cast(v, ViewGroup);
                                for (var i = 0; i < group.getChildCount(); i++) {
                                    scan(group.getChildAt(i));
                                }
                            }
                        }
                        scan(decor);
                    },
                    onComplete: function() {}
                });
            });
        } catch(e) {}
    }, 3000);

    console.log("[*] Ultimate All-in-One Script Loaded – Root, SSL, and Popup bypassed!");
});