import { describe, expect, test } from "bun:test";

import {
  CURTAIN_TRAVEL,
  DEFAULT_SECTION_STOPS,
  SECTION_COUNT,
  aweLevelAtScroll,
  computeSectionStops,
} from "@/about/motion";
import { formatAppVersion } from "@/about/version-format";

describe("about section awe scaling", () => {
  test("returns default stops until all five sections and viewport measurements arrive", () => {
    expect(computeSectionStops([260, 560, undefined, 1100, 1400], 700, 1650)).toEqual(DEFAULT_SECTION_STOPS);
    expect(computeSectionStops([260, 560, 880, 1180, 1440], 0, 1650)).toEqual(DEFAULT_SECTION_STOPS);
  });

  test("computes strictly increasing section milestones across both short and tall screens", () => {
    const sectionYs = [260, 560, 890, 1240, 1500];
    for (const viewportHeight of [540, 720, 920]) {
      const stops = computeSectionStops(sectionYs, viewportHeight, 1720, CURTAIN_TRAVEL);
      expect(stops).toHaveLength(SECTION_COUNT + 1);
      expect(stops[0]).toBe(0);
      for (let index = 1; index < stops.length; index += 1) {
        expect(stops[index] ?? 0).toBeGreaterThan(stops[index - 1] ?? 0);
      }
      // Reaching the bottom of the scroll view always completes level 5.
      const maxScroll = Math.max(CURTAIN_TRAVEL + 180, 1720 - viewportHeight);
      expect(aweLevelAtScroll(maxScroll, stops)).toBe(SECTION_COUNT);
    }
  });

  test("scales awe smoothly from 0 at rest through each section up to 5 at the footer", () => {
    const stops = [0, 110, 320, 560, 790, 960] as const;
    expect(aweLevelAtScroll(-20, stops)).toBe(0);
    expect(aweLevelAtScroll(0, stops)).toBe(0);
    expect(aweLevelAtScroll(55, stops)).toBeCloseTo(0.5, 5);
    expect(aweLevelAtScroll(110, stops)).toBe(1);
    expect(aweLevelAtScroll(320, stops)).toBe(2);
    expect(aweLevelAtScroll(560, stops)).toBe(3);
    expect(aweLevelAtScroll(790, stops)).toBe(4);
    expect(aweLevelAtScroll(960, stops)).toBe(5);
    expect(aweLevelAtScroll(1400, stops)).toBe(5);
  });
});

describe("about footer version formatting", () => {
  test("prefers native APK version and build code for embedded builds", () => {
    expect(
      formatAppVersion({
        nativeVersion: "0.2.0",
        nativeBuild: "14",
        expoConfigVersion: "0.1.0",
        isEmbeddedLaunch: true,
        updateId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      }),
    ).toBe("v0.2.0 (14)");
  });

  test("prefers OTA manifest version and appends short update ID when running an OTA update", () => {
    expect(
      formatAppVersion({
        nativeVersion: "0.1.0",
        nativeBuild: "14",
        expoConfigVersion: "0.1.3",
        isEmbeddedLaunch: false,
        updateId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      }),
    ).toBe("v0.1.3 (14 · a1b2c3d)");
  });

  test("falls back gracefully across Expo config, manifest, and missing build info", () => {
    expect(formatAppVersion({ nativeVersion: null, expoConfigVersion: "0.1.0" })).toBe("v0.1.0");
    expect(formatAppVersion({ nativeVersion: null, manifestVersion: "v1.4.2" })).toBe("v1.4.2");
    expect(formatAppVersion({ nativeVersion: "  ", expoConfigVersion: "" })).toBeNull();
  });
});
