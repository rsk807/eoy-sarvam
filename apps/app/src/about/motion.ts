/** Where the curtain rim docks once Kitty has pulled it all the way up. */
export const DOCKED_TOP = 104;

/** Vertical travel from the resting curtain rim down in the sky up to the docked rim. */
export const CURTAIN_TRAVEL = 198;

/** Resting vertical position of the curtain rim inside the SafeArea stage. */
export const REST_CURTAIN_TOP = DOCKED_TOP + CURTAIN_TRAVEL;

/** Five content sections drive five escalating levels of Kitty's "aww" expression. */
export const SECTION_COUNT = 5;

export type SectionStops = readonly [number, number, number, number, number, number];

export const DEFAULT_SECTION_STOPS: SectionStops = [0, 120, 340, 580, 820, 1040];

/**
 * Computes strictly increasing scrollY milestones [0, s1, s2, s3, s4, s5] from the measured
 * Y positions of the five About sections so every section triggers its next "aww" level cleanly,
 * regardless of screen height or font scale, and reaching the bottom always hits peak level 5.
 */
export const computeSectionStops = (
  sectionYs: ReadonlyArray<number | undefined>,
  viewportHeight: number,
  contentHeight: number,
  curtainTravel = CURTAIN_TRAVEL,
): SectionStops => {
  const measured = sectionYs.slice(0, SECTION_COUNT);
  if (
    measured.length < SECTION_COUNT ||
    measured.some((y) => y === undefined || !Number.isFinite(y)) ||
    viewportHeight <= 0 ||
    contentHeight <= 0
  ) {
    return DEFAULT_SECTION_STOPS;
  }

  const maxScroll = Math.max(curtainTravel + 180, contentHeight - viewportHeight);
  const minStep = Math.max(36, Math.min(80, maxScroll / (SECTION_COUNT + 1)));

  const stops: Array<number> = [0];
  for (let index = 0; index < SECTION_COUNT; index += 1) {
    const sectionY = measured[index] ?? 0;
    const progress = index / (SECTION_COUNT - 1);
    // Earlier sections trigger as they enter upper-middle focus; later sections trigger
    // lower down so even short screens smoothly step through all 5 levels before maxScroll.
    const focalFraction = 0.28 + progress * 0.54;
    const raw = index === SECTION_COUNT - 1 ? maxScroll * 0.94 : sectionY - viewportHeight * focalFraction;

    const prev = stops[index] ?? 0;
    const remaining = SECTION_COUNT - 1 - index;
    const lowerBound = index === 0 ? Math.max(54, curtainTravel * 0.45) : prev + minStep;
    const upperBound = Math.max(lowerBound, maxScroll - remaining * minStep);
    const clamped = Math.min(Math.max(raw, lowerBound), upperBound);
    stops.push(Math.round(clamped));
  }

  return [
    stops[0] ?? 0,
    stops[1] ?? DEFAULT_SECTION_STOPS[1],
    stops[2] ?? DEFAULT_SECTION_STOPS[2],
    stops[3] ?? DEFAULT_SECTION_STOPS[3],
    stops[4] ?? DEFAULT_SECTION_STOPS[4],
    stops[5] ?? DEFAULT_SECTION_STOPS[5],
  ];
};

/**
 * Pure worklet that maps scrollY onto a continuous awe level in [0, 5] across measured section stops.
 * 0 = resting smile, 1 = small aww (How it works), 2 = bigger aww (Our promise),
 * 3 = starry aww (Sarvam AI), 4 = adoring aww (Built by), 5 = peak radiant aww (Know more / Footer).
 */
export const aweLevelAtScroll = (scrollY: number, stops: ReadonlyArray<number>): number => {
  "worklet";
  if (scrollY <= 0 || stops.length < 2) {
    return 0;
  }
  const lastIndex = stops.length - 1;
  const lastStop = stops[lastIndex] ?? 1;
  if (scrollY >= lastStop) {
    return lastIndex;
  }

  for (let index = 0; index < lastIndex; index += 1) {
    const start = stops[index] ?? 0;
    const end = stops[index + 1] ?? start + 1;
    if (scrollY <= end) {
      const span = Math.max(1, end - start);
      const t = (scrollY - start) / span;
      return index + Math.max(0, Math.min(1, t));
    }
  }

  return lastIndex;
};
