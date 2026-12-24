// OTA updates only reach APKs with the same fingerprint. Editing package.json scripts does not change the native app.
/** @type {import("@expo/fingerprint").Config} */
module.exports = { sourceSkips: ["PackageJsonScriptsAll"] };
