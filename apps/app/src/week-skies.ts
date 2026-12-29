/** The colour at a part of the way down, from 0 to 1. */
export type Stop = readonly [at: number, color: string, opacity?: number];

export type Palette = {
  /** From the top of the picture down to the ground. The last colour is also the haze over far things. */
  sky: ReadonlyArray<Stop>;
  /** What stands in front. Far things are mixed from this and the haze. */
  near: string;
  /** Below the days. Its text is always light. */
  ground: string;
  /** The side that the light falls on. */
  light: string;
  /** Lit windows and lanterns. */
  lamp: string;
  orb: string;
};

type Sky = {
  /** High beside the words, or large and low behind the land. */
  sun: "high" | "low" | "veiled";
  air: "birds" | "clouds" | "rain" | "stars" | "aurora";
  light: Palette;
  dark: Palette;
};

/** In the dark theme only the last part above the ground may be bright, because light text stands on the rest. */
export const SKIES = {
  /** The colours of alpine-morning.jpg and alpine-twilight.jpg. */
  alpine: {
    sun: "high",
    air: "clouds",
    light: {
      sky: [
        [0, "#BCD3EC"],
        [0.55, "#DEE2EB"],
        [1, "#FBEFE8"],
      ],
      near: "#5E7FAE",
      ground: "#2F4A75",
      light: "#F4F8FD",
      lamp: "#FFD58A",
      orb: "#FFB74D",
    },
    dark: {
      sky: [
        [0, "#0A1020"],
        [0.5, "#1D2B4E"],
        [0.85, "#4D5A85"],
        [1, "#D3AFA8"],
      ],
      near: "#2A3B63",
      ground: "#0F1830",
      light: "#C9D6F0",
      lamp: "#FFD9A0",
      orb: "#DFE6F5",
    },
  },
  dawn: {
    sun: "high",
    air: "birds",
    light: {
      sky: [
        [0, "#CADDF0"],
        [0.5, "#EFE4E6"],
        [1, "#FFD8C2"],
      ],
      near: "#8A6F8E",
      ground: "#4B3D5E",
      light: "#FFF1E2",
      lamp: "#FFD9A3",
      orb: "#FF9E7A",
    },
    dark: {
      sky: [
        [0, "#12162B"],
        [0.5, "#2C2B4E"],
        [0.8, "#74506B"],
        [1, "#E0967B"],
      ],
      near: "#3A2E4F",
      ground: "#1A162B",
      light: "#FFC9A3",
      lamp: "#FFD39B",
      orb: "#F5E3D8",
    },
  },
  golden: {
    sun: "low",
    air: "birds",
    light: {
      sky: [
        [0, "#FCEBC8"],
        [0.55, "#FFDFA8"],
        [1, "#FFC983"],
      ],
      near: "#C27A3A",
      ground: "#7A4316",
      light: "#FFF3D6",
      lamp: "#FFE9A8",
      orb: "#F2872B",
    },
    dark: {
      sky: [
        [0, "#1F1420"],
        [0.5, "#4B2A30"],
        [0.85, "#9C5333"],
        [1, "#F0A452"],
      ],
      near: "#5A2F2A",
      ground: "#261316",
      light: "#FFCF85",
      lamp: "#FFD98F",
      orb: "#FFC064",
    },
  },
  monsoon: {
    sun: "veiled",
    air: "rain",
    light: {
      sky: [
        [0, "#B9C8D0"],
        [0.5, "#D7E1E1"],
        [1, "#EEF2EC"],
      ],
      near: "#5F8580",
      ground: "#2C4F4D",
      light: "#F3F8F4",
      lamp: "#FFE2A0",
      orb: "#FBFAF0",
    },
    dark: {
      sky: [
        [0, "#0D171B"],
        [0.5, "#1B2D33"],
        [0.8, "#3B545A"],
        [1, "#7C979A"],
      ],
      near: "#24403F",
      ground: "#0E1D1F",
      light: "#B9D3CF",
      lamp: "#FFD98F",
      orb: "#A9BFC0",
    },
  },
  starry: {
    sun: "high",
    air: "stars",
    light: {
      sky: [
        [0, "#C6C9EE"],
        [0.55, "#DEDDF5"],
        [1, "#F5E9F2"],
      ],
      near: "#6E6BB0",
      ground: "#3B3878",
      light: "#FBF7FF",
      lamp: "#FFE0A3",
      orb: "#FFFDF4",
    },
    dark: {
      sky: [
        [0, "#050817"],
        [0.5, "#0E1538"],
        [0.8, "#28326B"],
        [1, "#5B5C9E"],
      ],
      near: "#1F2757",
      ground: "#0A0E27",
      light: "#C5CCFF",
      lamp: "#FFE3A6",
      orb: "#F4F1E4",
    },
  },
  aurora: {
    sun: "veiled",
    air: "aurora",
    light: {
      sky: [
        [0, "#C4E9E3"],
        [0.55, "#DDF1EA"],
        [1, "#F6F4E4"],
      ],
      near: "#3F8F87",
      ground: "#17534F",
      light: "#F2FFF8",
      lamp: "#FFE7A6",
      orb: "#FFFBE6",
    },
    dark: {
      sky: [
        [0, "#03111A"],
        [0.5, "#07262F"],
        [0.8, "#0E4149"],
        [1, "#2B7F78"],
      ],
      near: "#0E3A42",
      ground: "#051A20",
      light: "#A9F5D8",
      lamp: "#FFE3A6",
      orb: "#CFF5E6",
    },
  },
  coral: {
    sun: "low",
    air: "clouds",
    light: {
      sky: [
        [0, "#F9CFC6"],
        [0.55, "#FDDFD2"],
        [1, "#FFEFD9"],
      ],
      near: "#CF6B66",
      ground: "#7E3040",
      light: "#FFF3E6",
      lamp: "#FFE3A8",
      orb: "#F4746A",
    },
    dark: {
      sky: [
        [0, "#1B0E25"],
        [0.5, "#4A1C3F"],
        [0.85, "#A13F56"],
        [1, "#F58B6C"],
      ],
      near: "#5B2145",
      ground: "#240D23",
      light: "#FFBE9C",
      lamp: "#FFD39B",
      orb: "#FFA27C",
    },
  },
} satisfies Record<string, Sky>;

export type SkyName = keyof typeof SKIES;
export const skyOf = (name: SkyName): Sky => SKIES[name];
