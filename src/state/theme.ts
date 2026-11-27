import { useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";
const KEY = "plural.desktop.theme";

function saved(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

const media = window.matchMedia("(prefers-color-scheme: dark)");

export function applyTheme(theme: Theme = saved()): void {
  const dark = theme === "dark" || (theme === "system" && media.matches);
  document.documentElement.classList.toggle("dark", dark);
}

media.addEventListener("change", () => applyTheme());

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(saved);
  useEffect(() => applyTheme(theme), [theme]);
  return [
    theme,
    (next) => {
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // The choice still applies until the window closes.
      }
      setTheme(next);
    },
  ];
}
