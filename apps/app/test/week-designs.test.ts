import { afterEach, describe, expect, test } from "bun:test";
import { addDays, formatISO, getISOWeeksInYear } from "date-fns";

import { LAYOUTS, SHAPES, artOf } from "@/week-art";
import type { Shape } from "@/week-art";
import { MOTIFS, WEEK_DESIGNS, designOf } from "@/week-designs";
import type { WeekDesign } from "@/week-designs";
import { mix } from "@/week-paths";
import type { Mark } from "@/week-paths";
import { SKIES } from "@/week-skies";

const USERS = Array.from(
  { length: 100 },
  (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
);

/** Every Monday of an ISO year, from the one in the week of 4 January. */
const mondaysOf = (year: number) => {
  const fourth = new Date(year, 0, 4);
  const first = addDays(fourth, -((fourth.getDay() + 6) % 7));
  return Array.from({ length: getISOWeeksInYear(fourth) }, (_, week) =>
    formatISO(addDays(first, week * 7), { representation: "date" }),
  );
};
const yearOf = (user: string | undefined, year: number) =>
  mondaysOf(year).map((from) => designOf(user, from));

test("the catalogue has a design for every week of the longest year, and each only once", () => {
  expect(WEEK_DESIGNS.length).toBeGreaterThanOrEqual(53);
  expect(new Set(WEEK_DESIGNS.map(({ id }) => id)).size).toBe(WEEK_DESIGNS.length);
  expect(WEEK_DESIGNS.filter(({ photo }) => photo).map(({ id }) => id)).toEqual(["alpine-alpine"]);
});

test("every sky has real colours in both themes, from the top to the ground", () => {
  for (const { light, dark } of Object.values(SKIES)) {
    for (const { sky, ...colors } of [light, dark]) {
      expect(sky[0]?.[0]).toBe(0);
      expect(sky.at(-1)?.[0]).toBe(1);
      for (const color of [...sky.map(([, color]) => color), ...Object.values(colors)]) {
        expect(color).toMatch(/^#[0-9A-F]{6}$/i);
      }
    }
  }
});

describe("one user", () => {
  test("never sees a design twice in a year of 52 or 53 weeks", () => {
    expect([mondaysOf(2027).length, mondaysOf(2026).length]).toEqual([52, 53]);
    expect(mondaysOf(2026)[0]).toBe("2025-12-29");
    expect(mondaysOf(2026)[52]).toBe("2026-12-28");
    for (const user of USERS) {
      expect(new Set(yearOf(user, 2027).map(({ id }) => id)).size).toBe(52);
      expect(new Set(yearOf(user, 2026).map(({ id }) => id)).size).toBe(53);
    }
  });

  test("never sees the same motif two weeks in a row, also over New Year", () => {
    for (const user of USERS) {
      const designs = Array.from({ length: 11 }, (_, index) => yearOf(user, 2025 + index)).flat();
      const repeats = designs.filter(({ motif }, index) => motif === designs[index - 1]?.motif);
      expect(repeats).toEqual([]);
    }
  });

  test("gets every motif in the first eight weeks", () => {
    const motifs = yearOf(USERS[0], 2027)
      .slice(0, MOTIFS.length)
      .map(({ motif }) => motif);
    expect(new Set(motifs).size).toBe(MOTIFS.length);
  });

  test("gets another order the next year", () => {
    expect(yearOf(USERS[0], 2028).map(({ id }) => id)).not.toEqual(
      yearOf(USERS[0], 2027).map(({ id }) => id),
    );
  });
});

test("users get different designs in the same week", () => {
  const counts = new Map<string, number>();
  for (const user of USERS) {
    const { id } = designOf(user, "2026-12-21");
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  expect(counts.size).toBeGreaterThan(35);
  expect(Math.max(...counts.values())).toBeLessThan(10);
});

test("the same user and week always get the same design", () => {
  // Written out, because an app update must not change the card of a week that is already there.
  expect(designOf(USERS[7], "2026-12-28").id).toBe("forest-dawn");
  expect(designOf(USERS[7], "2026-12-28")).toEqual(designOf(USERS[7], "2026-12-28"));
});

test("without a user there is still a design for each week", () => {
  expect(designOf(undefined, "2026-12-28").id).toBe("terraces-dawn");
  expect(designOf("", "2026-12-28")).toEqual(designOf(undefined, "2026-12-28"));
  expect(new Set(yearOf(undefined, 2026).map(({ id }) => id)).size).toBe(53);
});

describe("the week does not depend on the clock of the phone", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = zone;
  });

  test("in India, behind it and ahead of it", () => {
    const days = ["2025-12-29", "2026-12-28", "2027-01-04", "2028-02-28", "2028-03-06"];
    const read = (timeZone: string) => {
      process.env.TZ = timeZone;
      return days.map((from) => designOf(USERS[3], from).id);
    };
    const inIndia = read("Asia/Kolkata");
    expect(read("America/Los_Angeles")).toEqual(inIndia);
    expect(read("Pacific/Auckland")).toEqual(inIndia);
    expect(new Set(inIndia).size).toBe(days.length);
  });
});

const COLORS = {
  light: { accent: "#2F54EB", ink: "#111318" },
  dark: { accent: "#8EA6FF", ink: "#F3F5F8" },
};
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];
const WEEKS = {
  normal: { days: [4, 9, 2, 12, 7, 5, 10], best: 3, flat: false },
  even: { days: [6, 6, 6, 6, 6, 6, 6], best: 0, flat: false },
  "one huge day": { days: [0, 1, 0, 0, 0, 900, 2], best: 5, flat: false },
  "many tries and no coins": { days: [0, 0, 0, 0, 0, 0, 0], best: undefined, flat: false },
  flat: { days: [0, 0, 4, 0, 0, 0, 0], best: 2, flat: true },
  empty: { days: [0, 0, 0, 0, 0, 0, 0], best: undefined, flat: true },
};
const draw = (design: WeekDesign, week: (typeof WEEKS)[keyof typeof WEEKS], shape: Shape, theme: Theme) =>
  artOf(design, week, shape, theme === "dark", COLORS[theme]);
const each = (check: (design: WeekDesign, shape: Shape, theme: Theme) => void) => {
  for (const design of WEEK_DESIGNS) {
    for (const shape of SHAPES) {
      for (const theme of THEMES) {
        check(design, shape, theme);
      }
    }
  }
};

describe("the drawing", () => {
  test("has only real numbers in every kind of week, and not too many paths for a phone", () => {
    each((design, shape, theme) => {
      for (const week of Object.values(WEEKS)) {
        const { sky, land } = draw(design, week, shape, theme);
        const marks = [...sky, ...land];
        expect(marks.length).toBeLessThan(90);
        for (const { d, fill } of marks) {
          expect(d).toMatch(/^M[-\d. A-Za-z]+$/);
          expect(d).not.toMatch(/NaN|Infinity|undefined/);
          expect(JSON.stringify(fill) ?? "").not.toContain("null");
        }
      }
    });
  });

  test("shows how much was earned on each of the seven days", () => {
    each((design, shape, theme) => {
      const before = JSON.stringify(draw(design, WEEKS.normal, shape, theme).land);
      WEEKS.normal.days.forEach((_, changed) => {
        const days = WEEKS.normal.days.map((coins, index) => (index === changed ? 0 : coins));
        expect(JSON.stringify(draw(design, { ...WEEKS.normal, days }, shape, theme).land)).not.toBe(before);
      });
    });
  });

  test("marks the best day, and no day without coins", () => {
    each((design, shape, theme) => {
      for (const week of [WEEKS.normal, WEEKS.flat]) {
        const marked = draw(design, week, shape, theme).land;
        const unmarked = draw(design, { ...week, best: undefined }, shape, theme).land;
        expect(JSON.stringify(marked)).not.toBe(JSON.stringify(unmarked));
        if (!design.photo) {
          const { accent } = COLORS[theme];
          expect(JSON.stringify(marked)).toContain(accent);
          expect(JSON.stringify(unmarked)).not.toContain(accent);
        }
      }
    });
  });
});

const luminanceOf = (color: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const value = Number.parseInt(color.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
/** From WCAG 2. */
const contrastOf = (one: string, other: string) => {
  const [light = 0, dark = 0] = [luminanceOf(one), luminanceOf(other)].sort(
    (first, second) => second - first,
  );
  return (light + 0.05) / (dark + 0.05);
};
/** What a gradient looks like at some height. */
const colorAt = (fill: Mark["fill"], y: number) => {
  if (typeof fill !== "object" || fill.kind !== "down") {
    throw new Error("not a gradient from top to bottom");
  }
  const at = Math.min(1, Math.max(0, (y - fill.from) / (fill.to - fill.from)));
  const next = Math.max(
    1,
    fill.stops.findIndex(([stop]) => stop >= at),
  );
  const [from, to] = [fill.stops[next - 1], fill.stops[next]];
  if (!from || !to) {
    throw new Error("a gradient needs two colours");
  }
  return mix(from[1], to[1], (at - from[0]) / (to[0] - from[0]));
};

/** Whether a line comes to this height anywhere. A curve never leaves the points that it is made of. */
const isAt = (d: string, strokeWidth: number, y: number) => {
  const heights = (d.match(/-?[\d.]+/g) ?? []).map(Number).filter((_, index) => index % 2 === 1);
  return y > Math.min(...heights) - strokeWidth / 2 && y < Math.max(...heights) + strokeWidth / 2;
};

describe("text is easy to read", () => {
  const drawn = WEEK_DESIGNS.filter(({ photo }) => !photo);
  const ENOUGH = 4.5;

  test("the words on every sky, and on the clouds and lights in it", () => {
    for (const design of drawn) {
      for (const shape of SHAPES) {
        for (const theme of THEMES) {
          const layout = LAYOUTS[shape];
          const { ink } = COLORS[theme];
          const flatEnd = Math.max(
            ...[layout.flat, layout.flatWide].map(({ top, lineHeight }) => top + 4 * lineHeight),
          );
          const end = Math.max(layout.text.top + 3 * layout.text.lineHeight, flatEnd);
          const hasClouds = ["clouds", "rain"].includes(SKIES[design.sky].air);
          const [sky, ...air] = draw(design, WEEKS.normal, shape, theme).sky;
          for (let y = layout.heading; y <= end; y += 2) {
            const plain = colorAt(sky?.fill, y);
            expect(contrastOf(ink, plain)).toBeGreaterThan(ENOUGH);
            // Stars are too small to count, and the sun and moon stand beside the words.
            for (const { fill, opacity = 1 } of air) {
              if (hasClouds && typeof fill === "string" && opacity <= 0.5) {
                expect(contrastOf(ink, mix(plain, fill, opacity))).toBeGreaterThan(ENOUGH);
              }
            }
            // The northern lights are wide lines on top of each other.
            const lit = air.reduce(
              (under, { d, stroke, strokeWidth = 0, opacity = 1 }) =>
                stroke && strokeWidth > 5 && isAt(d, strokeWidth, y) ? mix(under, stroke, opacity) : under,
              plain,
            );
            expect(contrastOf(ink, lit)).toBeGreaterThan(ENOUGH);
          }
        }
      }
    }
  });

  test("the days, the numbers and the logo on the ground", () => {
    // The class text-night-text, at 80% for the small words.
    const TEXT = "#F8FAFC";
    for (const design of drawn) {
      for (const shape of SHAPES) {
        for (const theme of THEMES) {
          const { land } = draw(design, WEEKS.normal, shape, theme);
          const { base, height } = LAYOUTS[shape];
          for (let y = base + 6; y <= height; y += 2) {
            const ground = colorAt(land.at(-1)?.fill, y);
            expect(contrastOf(TEXT, ground)).toBeGreaterThan(ENOUGH);
            expect(contrastOf(mix(ground, TEXT, 0.8), ground)).toBeGreaterThan(ENOUGH);
          }
        }
      }
    }
  });
});
