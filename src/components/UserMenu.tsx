"use client";

import { useSyncExternalStore } from "react";
import { UserButton } from "@clerk/nextjs";
import { THEME_KEY } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("storage", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onChange);
  };
}

const isDark = () => document.documentElement.classList.contains("dark");
const hasChoice = () => localStorage.getItem(THEME_KEY) !== null;

function applyTheme(choice: "light" | "dark" | null) {
  if (choice) localStorage.setItem(THEME_KEY, choice);
  else localStorage.removeItem(THEME_KEY);
  const dark = choice ? choice === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
}

const MoonIcon = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);
const SunIcon = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

/** The avatar menu, with a dark mode switch added to it. */
export function UserMenu() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const chosen = useSyncExternalStore(subscribe, hasChoice, () => false);

  return (
    <UserButton
      appearance={{
        variables: dark
          ? {
              colorBackground: "#171717",
              colorForeground: "#ededed",
              colorMutedForeground: "#a1a1aa",
              colorNeutral: "#ededed",
              colorInput: "#27272a",
              colorInputForeground: "#ededed",
              colorBorder: "#3a3a40",
            }
          : undefined,
        elements: {
          userButtonAvatarBox: { outline: "2px solid rgba(255, 255, 255, 0.3)" },
        },
      }}
    >
      <UserButton.MenuItems>
        <UserButton.Action
          label={dark ? "Light mode" : "Dark mode"}
          labelIcon={dark ? SunIcon : MoonIcon}
          onClick={() => applyTheme(dark ? "light" : "dark")}
        />
        {/* Clerk wants only <Action> children, so no `false` placeholder when hidden. */}
        {...(chosen
          ? [
              <UserButton.Action
                key="system"
                label="Match device theme"
                labelIcon={MoonIcon}
                onClick={() => applyTheme(null)}
              />,
            ]
          : [])}
      </UserButton.MenuItems>
    </UserButton>
  );
}
