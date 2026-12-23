Java.perform(function () {
  var ESP = Java.use("com.runcloud.app.ESP");
  ESP.getString.overload('java.lang.String').implementation = function (k) {
    if (k.equals("securityType")) return "none";
    if (k.equals("vaultHex")) return "000000";
    return this.getString(k);
  };
});
