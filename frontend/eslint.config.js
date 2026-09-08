import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";
export default [
  { ignores: ["node_modules/**", "build/**", ".react-router/**", ".vercel/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } }, rules: { "@typescript-eslint/no-unused-vars": "off", "@typescript-eslint/no-explicit-any": "off" } },
];
