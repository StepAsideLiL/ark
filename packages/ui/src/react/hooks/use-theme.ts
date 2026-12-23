"use client";

import type { Dispatch, SetStateAction } from "react";

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

export interface UseThemeResult {
  theme: Theme;
  setTheme: Dispatch<SetStateAction<Theme>>;
  toggleTheme: () => void;
}

export function useTheme(initialTheme: Theme = "light"): UseThemeResult {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }, []);

  return { theme, setTheme, toggleTheme };
}
