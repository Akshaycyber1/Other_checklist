Java.perform(function() {
    console.log("[*] Nuke Popup Script Starting...");

    // ============================================================
    // 1. EARLY ROOT DETECTION BYPASS (before anything else)
    // ============================================================
    function bypassAllRootChecks() {
        try {
            // Sentry
            var RootChecker = Java.use("io.sentry.android.core.internal.util.RootChecker");
            RootChecker.isDeviceRooted.implementation = function() { return false; };
        } catch(e) {}
        try {
            // RootBeer
            var RootBeer = Java.use("com.scottyab.rootbeer.RootBeer");
            RootBeer.isRooted.implementation = function() { return false; };
            RootBeer.detectRootManagementApps.overload().implementation = function() { return false; };
            RootBeer.checkForBinary.implementation = function(s) { return false; };
            RootBeer.checkSuExists.implementation = function() { return false; };
            RootBeer.checkForRootNative.implementation = function() { return false; };
            RootBeer.canLoadNativeLibrary.implementation = function() { return false; };
        } catch(e) {}
        try {
            // JailMonkey
            var GreaterThan23 = Java.use("com.gantix.JailMonkey.Rooted.GreaterThan23");
            GreaterThan23.checkRooted.implementation = function() { return false; };
            var LessThan23 = Java.use("com.gantix.JailMonkey.Rooted.LessThan23");
            LessThan23.checkRooted.implementation = function() { return false; };
        } catch(e) {}
        // Spoof properties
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

    // Run immediately
    bypassAllRootChecks();

    // ============================================================
    // 2. BLOCK VIEW ADDITION / VISIBILITY FOR WARNING POPUP
    // ============================================================

    // Hook View.setVisibility – if the view contains warning text, hide it
    try {
        var View = Java.use("android.view.View");
        var TextView = Java.use("android.widget.TextView");
        View.setVisibility.implementation = function(visibility) {
            // If this view or its children contain warning text, set to GONE
            var self = this;
            var shouldHide = false;
            try {
                // Check if this is a TextView and has warning text
                if (self.getClass().getName().indexOf("TextView") !== -1) {
                    var text = self.getText();
                    if (text) {
                        var str = text.toString();
                        if (str.indexOf("Security") !== -1 || str.indexOf("Warning") !== -1 || str.indexOf("Network Error") !== -1) {
                            shouldHide = true;
                        }
                    }
                }
                // Also check all children recursively (simplified)
                if (self instanceof Java.use("android.view.ViewGroup").class) {
                    var vg = Java.cast(self, Java.use("android.view.ViewGroup"));
                    for (var i = 0; i < vg.getChildCount(); i++) {
                        var child = vg.getChildAt(i);
                        // We could recursively check, but we'll just hide the whole group
                        // Instead, we'll check child text in a simple way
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
                // Set to GONE
                return this.setVisibility(8); // GONE = 8
            }
            return this.setVisibility(visibility);
        };
    } catch(e) { console.log("[!] View.setVisibility hook failed: " + e); }

    // Hook ViewGroup.addView – prevent adding warning views
    try {
        var ViewGroup = Java.use("android.view.ViewGroup");
        ViewGroup.addView.overload('android.view.View').implementation = function(child) {
            // Check if child or its children contain warning text
            var shouldBlock = false;
            try {
                if (child instanceof TextView) {
                    var text = child.getText();
                    if (text && (text.toString().indexOf("Security") !== -1 || text.toString().indexOf("Warning") !== -1 || text.toString().indexOf("Network Error") !== -1)) {
                        shouldBlock = true;
                    }
                }
                // Could also traverse children, but we'll skip for performance
            } catch(e) {}
            if (shouldBlock) {
                console.log("[UI] Blocking addView of warning view");
                // Do not add
                return;
            }
            return this.addView(child);
        };
    } catch(e) { console.log("[!] ViewGroup.addView hook failed: " + e); }

    // ============================================================
    // 3. HOOK WINDOW MANAGER TO REMOVE POPUP WINDOWS
    // ============================================================
    try {
        var WindowManager = Java.use("android.view.WindowManager");
        // There are multiple addView overloads; we'll hook the main one
        WindowManager.addView.overload('android.view.View', 'android.view.ViewGroup$LayoutParams').implementation = function(view, params) {
            // Check if this view is a popup
            var shouldBlock = false;
            try {
                // Check if view's context is an Activity and if it has a DecorView with warning text
                // Simpler: if the view's class name contains "Dialog" or "Popup"
                var className = view.getClass().getName();
                if (className.indexOf("Dialog") !== -1 || className.indexOf("Popup") !== -1 || className.indexOf("Alert") !== -1) {
                    // We'll assume it's a warning dialog – block it
                    console.log("[UI] Blocking WindowManager.addView for " + className);
                    shouldBlock = true;
                }
                // Also check if the view contains warning text (like above)
                if (!shouldBlock && view instanceof ViewGroup) {
                    // Quick check for text
                    // We'll just scan a few levels to keep performance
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
                // Do not add
                return;
            }
            return this.addView(view, params);
        };
    } catch(e) { console.log("[!] WindowManager.addView hook failed: " + e); }

    // ============================================================
    // 4. BLOCK ALERTDIALOG AND DIALOG (already, but reinforce)
    // ============================================================
    try {
        var Dialog = Java.use("android.app.Dialog");
        Dialog.show.implementation = function() {
            console.log("[UI] Dialog.show blocked");
            // Do not show
            return;
        };
        var AlertDialogBuilder = Java.use("android.app.AlertDialog$Builder");
        AlertDialogBuilder.show.implementation = function() {
            console.log("[UI] AlertDialog.Builder.show blocked");
            return null;
        };
    } catch(e) {}

    // ============================================================
    // 5. REACT NATIVE – Try to suppress warning component
    // ============================================================
    // We'll attempt to find the ReactRootView and evaluate JS to hide the modal.
    // This is a shot – many React Native apps expose a global variable.
    // We'll use a simple approach: hook ReactContext's initialize method.
    try {
        var ReactContext = Java.use("com.facebook.react.bridge.ReactContext");
        ReactContext.initializeWithReactInstanceManager.implementation = function(reactInstanceManager, jsExecutor) {
            console.log("[RN] ReactContext initialized, injecting JS...");
            // After initialization, we can try to run JS to disable the warning.
            // We'll do it asynchronously.
            var ctx = this;
            setTimeout(function() {
                try {
                    // Get the CatalystInstance
                    var catalyst = reactInstanceManager.getCurrentReactContext().getCatalystInstance();
                    // Call a JS function to suppress warnings – we can try to override the Alert module.
                    // We'll send a JS script to run.
                    var jsCode = `
                        (function() {
                            console.log("[Frida] JS injected to suppress security warnings");
                            // Override Alert.alert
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
                            // Also override Modal
                            if (typeof Modal !== 'undefined') {
                                // We can't override the component directly, but we can try to override the render
                            }
                            // If there's a global variable like __DEV__ we can set to false
                            if (typeof __DEV__ !== 'undefined') __DEV__ = false;
                        })();
                    `;
                    catalyst.runJSBundle(jsCode, "frida-injection");
                    console.log("[RN] JS injection sent.");
                } catch(e) { console.log("[RN] JS injection failed: " + e); }
            }, 1000); // wait a bit for React to initialize
            return this.initializeWithReactInstanceManager(reactInstanceManager, jsExecutor);
        };
    } catch(e) { console.log("[!] ReactContext hook failed: " + e); }

    // ============================================================
    // 6. ALTERNATIVE: use Java.choose to find and dismiss any warning view
    // ============================================================
    // Periodically scan for views with warning text and remove them
    setInterval(function() {
        try {
            Java.perform(function() {
                var View = Java.use("android.view.View");
                var ViewGroup = Java.use("android.view.ViewGroup");
                var TextView = Java.use("android.widget.TextView");
                // Get root views via WindowManagerGlobal or ActivityThread
                // For simplicity, we'll attempt to get the current activity and scan its decor view
                var activity = Java.choose("android.app.Activity", {
                    onMatch: function(inst) {
                        var decor = inst.getWindow().getDecorView();
                        // Scan recursively and hide warning views
                        function scan(v) {
                            if (!v) return;
                            var className = v.getClass().getName();
                            if (className.indexOf("TextView") !== -1) {
                                var txt = v.getText();
                                if (txt && (txt.toString().indexOf("Security") !== -1 || txt.toString().indexOf("Warning") !== -1 || txt.toString().indexOf("Network Error") !== -1)) {
                                    console.log("[SCAN] Found warning text, hiding view");
                                    v.setVisibility(8); // GONE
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
    }, 3000); // every 3 seconds

    console.log("[*] Ultimate Nuke Popup Script Loaded");
});