Java.perform(function () {

  var SP = Java.use("android.app.SharedPreferencesImpl");

  SP.getString.overload(
    'java.lang.String',
    'java.lang.String'
  ).implementation = function (key, def) {

    var realValue = this.getString(key, def);
    console.log("[SP] " + key + " => " + realValue);

    if (key.equals("securityType")) {
      console.log("[+] Forcing securityType = none");
      return "none";
    }

    if (key.equals("vaultHex")) {
      console.log("[+] Forcing vaultHex = 000000");
      return "000000";
    }

    return realValue;
  };
});
