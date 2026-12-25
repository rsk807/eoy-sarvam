import type { AppType } from "@playcosi/api";
import { hc } from "hono/client";

export const api = hc<AppType>(process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000");
