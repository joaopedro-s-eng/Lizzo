"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};
const options = { light: "Claro", dark: "Escuro" };

function MigrateTheme() {
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme === "contrast") setTheme("dark");
  }, [theme, setTheme]);
  return null;
}

export function Appearance({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="data-theme"
      themes={Object.keys(options)}
      defaultTheme="light"
      enableSystem={false}
      enableColorScheme={false}
      storageKey="lizzo-theme"
      disableTransitionOnChange
    >
      <MigrateTheme />
      {children}
    </ThemeProvider>
  );
}
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const active = ready && theme === "dark" ? "dark" : "light";
  const Icon = active === "dark" ? Moon : Sun;
  return (
    <label
      className="theme-picker"
      title={"Tema · " + options[active]}
    >
      <Icon aria-hidden="true" />
      <select
        aria-label="Tema"
        value={active}
        onChange={(e) => setTheme(e.target.value)}
      >
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
