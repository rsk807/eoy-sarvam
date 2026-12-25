/**
 * The apps that may use our passkeys: package name, and the SHA-256 of the certificate that signs the APK.
 * Neither is a secret. Read the certificate of a new build with `apksigner verify --print-certs app.apk`.
 */
const ANDROID_APPS = [
  {
    package: "com.playcosi.stopprocrastinating",
    certificate: "cfc0dcd3fc119afa1f12c1ef0c6b5811efaebf24e86d61f16c0891858e809a18",
  },
  {
    package: "com.playcosi.stopprocrastinating.dev",
    certificate: "afdea137a2465215eb41ea2e1c8440a352c600b9960df0babd0865cd49c47faf",
  },
];

/** What Android puts in a passkey response in place of a website's address. */
export const APP_ORIGINS = ANDROID_APPS.map(
  ({ certificate }) => `android:apk-key-hash:${Buffer.from(certificate, "hex").toString("base64url")}`,
);

/** Served at /.well-known/assetlinks.json. Android refuses passkeys for a domain that does not list the app. */
export const ASSET_LINKS = ANDROID_APPS.map(({ package: name, certificate }) => ({
  relation: ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
  target: {
    namespace: "android_app",
    package_name: name,
    sha256_cert_fingerprints: [certificate.toUpperCase().replaceAll(/(..)(?=.)/g, "$1:")],
  },
}));
