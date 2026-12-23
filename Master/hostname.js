Java.perform(function () {

    var JSONArray = Java.use("org.json.JSONArray");
    var JSONObject = Java.use("org.json.JSONObject");

    var Cmd = Java.use(
        "com.dronedeploy.beta.command.SentryCapturingCordovaCommand"
    );

    Cmd.doExecute.implementation = function (jsonArray, callback) {

        console.log("[+] doExecute hijacked");

        var payload = JSONObject.$new();
        payload.put("username", "fake_admin@corp");
        payload.put("thirdPartyCamera", true);

        var flags = JSONObject.$new();
        flags.put("mobileLoggingEnabled", true);
        flags.put("internalFeature", true);
        flags.put("devMenu", true);

        payload.put("launchDarklyPermissions", flags);

        var arr = JSONArray.$new();
        arr.put(payload);

        console.log("[+] Injected JSON: " + payload.toString());

        // call original function with malicious data
        return this.doExecute(arr, callback);
    };
});
