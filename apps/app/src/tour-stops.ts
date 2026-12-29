import { createContext, useContext } from "react";
import type { ComponentRef, RefObject } from "react";
import type { View } from "react-native";

export type Stop = "water" | "next" | "plus" | "friends";
export type Stops = Record<Stop, RefObject<ComponentRef<typeof View> | null>>;

export const StopsContext = createContext<Stops | null>(null);

/** Lets the tour point at a part of Home. Does nothing outside the tour. */
export const useStop = (stop: Stop) => useContext(StopsContext)?.[stop] ?? null;
