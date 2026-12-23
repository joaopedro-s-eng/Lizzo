"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Sun, Contrast } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

const subscribe = () => () => {};
const options = { light: "Claro", dark: "Escuro", contrast: "Alto contraste" };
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
  const active =
    ready && theme && Object.hasOwn(options, theme) ? theme : "light";
  const Icon =
    active === "dark" ? Moon : active === "contrast" ? Contrast : Sun;
  return (
    <label
      className="theme-picker"
      title={"Tema · " + options[active as keyof typeof options]}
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
