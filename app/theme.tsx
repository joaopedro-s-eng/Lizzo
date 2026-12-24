"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { Moon, Sun, Contrast, Check } from "lucide-react";
import { DropdownMenu } from "radix-ui";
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
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className="theme-picker"
        aria-label="Escolher tema"
        title={"Tema · " + options[active as keyof typeof options]}
      >
        <Icon aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="theme-menu"
          align="end"
          sideOffset={9}
          collisionPadding={12}
        >
          <DropdownMenu.Label className="theme-label">
            Aparência
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={active} onValueChange={setTheme}>
            {Object.entries(options).map(([key, name]) => {
              const Glyph =
                key === "light" ? Sun : key === "dark" ? Moon : Contrast;
              return (
                <DropdownMenu.RadioItem
                  key={key}
                  value={key}
                  className="theme-choice"
                >
                  <Glyph aria-hidden="true" /> {name}
                  <DropdownMenu.ItemIndicator>
                    <Check aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              );
            })}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
