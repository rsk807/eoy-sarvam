import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...(cloudflare.ignorePatterns ?? []),
    "**/dist/**",
    "**/target/**",
    "**/.expo/**",
    "**/android/**",
    "**/ios/**",
    "**/targets/**",
    "**/*.d.ts",
  ],
  overrides: [
    {
      // Expo loads these as CommonJS.
      files: ["apps/app/{babel,metro,fingerprint}.config.js"],
      rules: { "typescript/no-require-imports": "off" },
    },
    {
      // Every text is in src/i18n/locales, or people who chose another language would see English.
      files: ["apps/app/src/**/*.tsx"],
      rules: { "react/jsx-no-literals": "error" },
    },
    {
      // Friends and Challenges came after the plan in issue 31, so they are still in English.
      files: ["apps/app/src/app/{friends,challenge}/**/*.tsx"],
      rules: { "react/jsx-no-literals": "off" },
    },
    {
      // An async event handler is fine as long as it handles its own errors.
      files: ["**/*.tsx"],
      rules: {
        "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      },
    },
  ],
});
