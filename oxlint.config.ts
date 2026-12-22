import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "promise", "node"],
  categories: {
    correctness: "error",
    suspicious: "warn",
    perf: "warn",
  },
  env: {
    es2024: true,
    node: true,
  },
  globals: {
    Bun: "readonly",
  },
  rules: {
    "eslint/eqeqeq": ["error", "always"],
    "eslint/no-console": "warn",
    "eslint/no-var": "error",
    "eslint/prefer-const": "error",
    "typescript/consistent-type-imports": [
      "error",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "typescript/no-explicit-any": "warn",
    "unicorn/prefer-node-protocol": "error",
  },
  overrides: [
    {
      files: ["**/*.test.ts", "**/*.spec.ts", "**/test/**", "**/tests/**"],
      rules: {
        "eslint/no-console": "off",
        "typescript/no-explicit-any": "off",
      },
    },
    {
      files: [".opencode/scripts/**/*.ts"],
      rules: {
        "eslint/no-console": "off",
      },
    },
  ],
  ignorePatterns: [
    "**/node_modules/**",
    "**/dist/**",
    "**/coverage/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "**/blob-report/**",
    "**/playwright/.cache/**",
    "**/.playwright-cli/**",
    "**/.turbo/**",
    "bun.lock",
  ],
});
