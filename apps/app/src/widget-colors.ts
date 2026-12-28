import type { HexColor } from "react-native-android-widget";

/** The same values as in global.css, which Android cannot read when it draws the widget without the app. */
export const WIDGET_COLORS = {
  light: {
    card: "#ffffff",
    sand: "#efece6",
    ink: "#111318",
    streak: "#ffb020",
    "on-streak": "#111318",
  },
  dark: {
    card: "#141720",
    sand: "#1c202b",
    ink: "#f3f5f8",
    streak: "#2b1e0a",
    "on-streak": "#ffc04a",
  },
} as const satisfies Record<"light" | "dark", Record<string, HexColor>>;

export type WidgetTheme = keyof typeof WIDGET_COLORS;
