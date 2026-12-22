import { defineConfig } from "oxfmt";

export default defineConfig({
  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  bracketSpacing: true,
  arrowParens: "always",
  endOfLine: "lf",
  sortImports: {
    groups: [
      "type",
      "side_effect",
      ["builtin", "external"],
      "internal",
      ["parent", "sibling", "index"],
      "unknown",
    ],
    newlinesBetween: true,
  },
  sortPackageJson: {
    sortScripts: true,
  },
  sortTailwindcss: {
    functions: ["clsx", "cn", "cva", "tw"],
  },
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
