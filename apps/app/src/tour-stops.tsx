import { createContext, createRef, useContext } from "react";
import type { ComponentRef, ReactNode, RefObject } from "react";
import { View } from "react-native";
import type { ScrollView } from "react-native";

import { STEPS } from "@/tour-steps";
import type { Stop } from "@/tour-steps";

type Tour = {
  stops: ReadonlyMap<Stop, RefObject<ComponentRef<typeof View> | null>>;
  /** The page that is open, to scroll to a part of it. */
  page: RefObject<ComponentRef<typeof ScrollView> | null>;
};

export const createTour = (): Tour => ({
  stops: new Map(STEPS.map(({ stop }) => [stop, createRef<ComponentRef<typeof View>>()])),
  page: createRef<ComponentRef<typeof ScrollView>>(),
});

export const TourContext = createContext<Tour | null>(null);

/** Lets the tour point at a part of a screen. Does nothing outside the tour. */
export const useStop = (stop: Stop | undefined) => {
  const tour = useContext(TourContext);
  return (stop && tour?.stops.get(stop)) ?? null;
};

export const useTourPage = () => useContext(TourContext)?.page ?? null;

/** For a part of a screen that has no view of its own to point at. */
export function TourStop({ stop, children }: { stop: Stop; children: ReactNode }) {
  return <View ref={useStop(stop)}>{children}</View>;
}
