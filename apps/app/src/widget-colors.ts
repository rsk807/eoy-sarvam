import type { HexColor } from "react-native-android-widget";

/** The same values as in global.css, which Android cannot read when it draws the widget without the app. */
export const WIDGET_COLORS = {
  light: {
    card: "#ffffff",
    sand: "#efece6",
    ink: "#111318",
    mind: "#2f54eb",
    health: "#0b7a70",
    strength: "#b45309",
    charisma: "#6d28d9",
    streak: "#ffb020",
    "on-streak": "#111318",
  },
  dark: {
    card: "#141720",
    sand: "#1c202b",
    ink: "#f3f5f8",
    mind: "#8ea6ff",
    health: "#2dd4bf",
    strength: "#fbbf24",
    charisma: "#b9a2fb",
    streak: "#2b1e0a",
    "on-streak": "#ffc04a",
  },
} as const satisfies Record<"light" | "dark", Record<string, HexColor>>;

export type WidgetTheme = keyof typeof WIDGET_COLORS;
