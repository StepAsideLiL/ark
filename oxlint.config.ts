import { fileURLToPath } from "node:url";
import { defineConfig } from "oxlint";

const tailwindEntryPoint = fileURLToPath(
  new URL("packages/ui/src/react/style/global.css", import.meta.url),
);
const arkPlugin = fileURLToPath(new URL("oxlint-plugins/ark.mjs", import.meta.url));

export default defineConfig({
  plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "promise", "node"],
  jsPlugins: ["oxlint-tailwindcss", arkPlugin],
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
  settings: {
    tailwindcss: {
      entryPoint: tailwindEntryPoint,
    },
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
    "unicorn/no-array-sort": "off",
    "ark/no-array-sort": "error",
    "eslint/no-await-in-loop": "off",
    "ark/no-await-in-loop": "error",
    "tailwindcss/enforce-canonical": "warn",
    "tailwindcss/no-conflicting-classes": "error",
    // Non-Tailwind marker class on the Editor host.
    "tailwindcss/no-unknown-classes": ["error", { allowlist: ["editor-host"] }],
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
