import { expect, test } from "bun:test";

import { cn, cva } from "../src/react/libs/cn.ts";

test("cn merges conflicting Tailwind classes", () => {
  expect(cn("bg-card px-2", "bg-primary px-3")).toBe("bg-primary px-3");
});

test("cva composes base, variants and className through cn", () => {
  const badge = cva({
    base: "rounded-md text-xs",
    variants: {
      tone: {
        info: "bg-card text-card-foreground",
        warning: "bg-destructive text-foreground",
      },
    },
    defaultVariants: {
      tone: "info",
    },
  });

  expect(badge()).toBe("rounded-md text-xs bg-card text-card-foreground");
  expect(badge({ tone: "warning", className: "bg-card" })).toBe(
    "rounded-md text-xs text-foreground bg-card",
  );
});
