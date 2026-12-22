import { defineConfig } from "oxlint";

import baseConfig from "../../oxlint.config.ts";

export default defineConfig({
  ...baseConfig,
  env: {
    ...baseConfig.env,
    browser: true,
  },
  overrides: [
    ...(baseConfig.overrides ?? []),
    {
      files: ["**/*.test.ts"],
      rules: {
        "eslint/no-console": "off",
        "typescript/no-explicit-any": "off",
      },
    },
    {
      files: ["src/main.tsx"],
      rules: {
        "import/no-unassigned-import": "off",
      },
    },
  ],
});
