import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/.next/**",
      "**/.turbo/**",
      "**/node_modules/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["packages/**/*.{ts,tsx}"],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "@fullstack-saas-lab/*/src",
            "@fullstack-saas-lab/*/src/*",
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/**/*.mjs", "packages/**/test/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
);
