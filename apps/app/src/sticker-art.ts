import type { Currency } from "@/me";

/** Drawn to match the cat. Text and not elements, because Android's widget can only draw text. */
const ART = {
  todo: `
    <rect x="10" y="9" width="40" height="50" rx="8" fill="#4F6BF0"/>
    <rect x="15" y="15" width="30" height="39" rx="4" fill="#FFFFFF"/>
    <rect x="21" y="5" width="18" height="11" rx="5" fill="#C4CCDA"/>
    <path d="M19.5 26l3 3 5-6M19.5 38l3 3 5-6" fill="none" stroke="#58C211" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 27h8M32 39h5" stroke="#B9C3D6" stroke-width="3.4" stroke-linecap="round"/>
    <g transform="rotate(38 48 44)">
    <path d="M44 24h9v27l-4.5 8-4.5-8z" fill="#FBBF24"/>
    <path d="M44 51h9l-4.5 8z" fill="#F7DDB0"/>
    <path d="M47 55.5h3L48.5 59z" fill="#0E141B"/>
    <path d="M44 27v-3a4.5 4.5 0 0 1 9 0v3z" fill="#F2798D"/>
    </g>
  `,
  water: `
    <path d="M13 9h38l-5 43a7 7 0 0 1-7 6H25a7 7 0 0 1-7-6z" fill="#CFE9F5"/>
    <path d="M15.6 25c6-4 11 3.5 17 0s10-2 15.8 0l-3.2 26a5 5 0 0 1-5 4.3H23.8a5 5 0 0 1-5-4.3z" fill="#38BDF0"/>
    <path d="M15.6 25c6-4 11 3.5 17 0s10-2 15.8 0l-.7 5.5c-5-2-10-2-15.5 1s-10-2-15.9 0z" fill="#7FDDF8"/>
    <path d="M21 15l3.5 32" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" opacity="0.85"/>
    <circle cx="37" cy="40" r="2.6" fill="#BDEFFD"/>
    <circle cx="32" cy="47" r="1.9" fill="#BDEFFD"/>
  `,
  book: `
    <path d="M4 17c10-5 20-4 28 2 8-6 18-7 28-2v36c-10-4-20-3-28 3-8-6-18-7-28-3z" fill="#4F6BF0"/>
    <path d="M9 14c9-3 17-2 23 4v33c-6-5-14-6-23-4z" fill="#FFFFFF"/>
    <path d="M55 14c-9-3-17-2-23 4v33c6-5 14-6 23-4z" fill="#E4EAF8"/>
    <path d="M14.5 23c4-0.8 8-0.3 12 1.5M14.5 31c4-0.8 8-0.3 12 1.5M14.5 39c4-0.8 8-0.3 12 1.5" stroke="#B9C3D6" stroke-width="2.8" stroke-linecap="round" fill="none"/>
    <path d="M41 12.6c3-0.6 5.5-0.6 8-0.2V33l-4-3.5L41 33z" fill="#58C211"/>
  `,
  maths: `
    <rect x="11" y="5" width="42" height="54" rx="10" fill="#8A63E8"/>
    <rect x="17" y="11.5" width="30" height="13" rx="4" fill="#0E141B"/>
    <path d="M34 15l5.5 6M39.5 15L34 21" stroke="#6EDA1A" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M22 18h6" stroke="#6EDA1A" stroke-width="2.6" stroke-linecap="round"/>
    <g fill="#FFFFFF">
    <rect x="17" y="30" width="8" height="8" rx="3"/>
    <rect x="28" y="30" width="8" height="8" rx="3"/>
    <rect x="17" y="42" width="8" height="8" rx="3"/>
    <rect x="28" y="42" width="8" height="8" rx="3"/>
    </g>
    <rect x="39" y="30" width="8" height="8" rx="3" fill="#F2798D"/>
    <rect x="39" y="42" width="8" height="8" rx="3" fill="#FBBF24"/>
  `,
  gym: `
    <g transform="rotate(-32 32 32)">
    <rect x="8" y="28.5" width="48" height="7" rx="3.5" fill="#7D8799"/>
    <rect x="11" y="13" width="11" height="38" rx="5" fill="#C4CCDA"/>
    <rect x="42" y="13" width="11" height="38" rx="5" fill="#C4CCDA"/>
    <rect x="3" y="19" width="10" height="26" rx="4.5" fill="#FBBF24"/>
    <rect x="51" y="19" width="10" height="26" rx="4.5" fill="#FBBF24"/>
    <path d="M14.5 18v11M45.5 18v11" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
    </g>
  `,
  call: `
    <g transform="rotate(-42 30 36)">
    <path d="M10 36c0-16 40-16 40 0" fill="none" stroke="#8A63E8" stroke-width="11"/>
    <rect x="3.5" y="31" width="17" height="17" rx="6" fill="#6D3FD6"/>
    <rect x="39.5" y="31" width="17" height="17" rx="6" fill="#6D3FD6"/>
    <path d="M19 27.5c6-3 15-3 21 0" fill="none" stroke="#C9B4FA" stroke-width="2.8" stroke-linecap="round"/>
    </g>
    <path d="M47 24c-9-6.5-11-11.5-8-15.5 2.7-3.3 6.5-1.7 8 1.5 1.5-3.2 5.3-4.8 8-1.5 3 4 1 9-8 15.5z" fill="#F2798D"/>
  `,
  fire: `
    <path d="M33 4c3 11 19 17 19 34a20 20 0 0 1-40 0c0-8 4-13 8-17 1 5 3 7 6 8 0-10 2-18 7-25z" fill="#FF8A1F"/>
    <path d="M33 29c2 7 9 9 9 17a10 10 0 0 1-20 0c0-4 2-7 4-9 1 3 2 4 4 4 0-5 1-9 3-12z" fill="#FFD04A"/>
  `,
  padlock: `
    <path d="M19 30v-9a13 13 0 0 1 26 0v9" fill="none" stroke="#9AA5B8" stroke-width="7"/>
    <rect x="9" y="27" width="46" height="33" rx="10" fill="#FBBF24"/>
    <g fill="#0E141B">
    <ellipse cx="32" cy="47" rx="6" ry="4.8"/>
    <circle cx="24.5" cy="41" r="2.5"/>
    <circle cx="29.5" cy="37.7" r="2.5"/>
    <circle cx="34.7" cy="37.7" r="2.5"/>
    <circle cx="39.5" cy="41" r="2.5"/>
    </g>
  `,
  photo: `
    <path d="M21 17l3-7h16l3 7z" fill="#7D8799"/>
    <rect x="4" y="15" width="56" height="40" rx="10" fill="#C4CCDA"/>
    <path d="M4 27h56v16H4z" fill="#F2798D"/>
    <circle cx="32" cy="35" r="14" fill="#FFFFFF"/>
    <circle cx="32" cy="35" r="10" fill="#0E141B"/>
    <circle cx="28.5" cy="31.5" r="3" fill="#FFFFFF"/>
    <circle cx="52" cy="21.5" r="2.4" fill="#FFFFFF"/>
  `,
  laptop: `
    <rect x="10" y="11" width="44" height="33" rx="6" fill="#7D8799"/>
    <rect x="14" y="15" width="36" height="25" rx="3" fill="#0E141B"/>
    <path d="M21 23l5 4.5-5 4.5M30 33h8" fill="none" stroke="#6EDA1A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M3 45h58c0 5-3 8-8 8H11c-5 0-8-3-8-8z" fill="#C4CCDA"/>
  `,
  bell: `
    <circle cx="32" cy="53" r="6.5" fill="#E08E0B"/>
    <path d="M32 6c-11 0-18 8-18 19 0 13-6 15-6 21 0 3 2 4 5 4h38c3 0 5-1 5-4 0-6-6-8-6-21C50 14 43 6 32 6z" fill="#FBBF24"/>
    <path d="M23 21c1-4 3-6 6-7" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" fill="none" opacity="0.8"/>
  `,
  quiz: `
    <path d="M16 7h32a10 10 0 0 1 10 10v22a10 10 0 0 1-10 10H33L20 59V49h-4A10 10 0 0 1 6 39V17A10 10 0 0 1 16 7z" fill="#58C211"/>
    <path d="M25 21.5c0-9 14-9 14 0 0 5.5-7 5.5-7 11" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
    <circle cx="32" cy="40.5" r="3" fill="#FFFFFF"/>
  `,
  shoe: `
    <path d="M7 20c5 4 11 4 15 0l3-4c7 11 15 16 26 19 6 2 9 5 9 11v3H6V26c0-2 0-4 1-6z" fill="#F2798D"/>
    <path d="M5 46h55v3a7 7 0 0 1-7 7H11a6 6 0 0 1-6-6z" fill="#C4CCDA"/>
    <path d="M27 29l6-5M33 34.5l6-5M39.5 38.5l5-5" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M6 33c5 0 9 3 10 13H6z" fill="#FFFFFF" fill-opacity="0.45"/>
  `,
  timer: `
    <path d="M16 9h32v7c0 8-6 12-11 16 5 4 11 8 11 16v7H16v-7c0-8 6-12 11-16-5-4-11-8-11-16z" fill="#CFE9F5"/>
    <path d="M20 19h24c-2 5-7 8-12 12-5-4-10-7-12-12zM19 51c1-6 7-8 13-13 6 5 12 7 13 13z" fill="#FBBF24"/>
    <path d="M32 30v10" stroke="#FBBF24" stroke-width="2.6"/>
    <rect x="10" y="4" width="44" height="9" rx="4.5" fill="#B87443"/>
    <rect x="10" y="51" width="44" height="9" rx="4.5" fill="#B87443"/>
  `,
  night: `
    <path d="M39 6A27 27 0 1 0 58 42 22 22 0 0 1 39 6z" fill="#FBBF24"/>
    <circle cx="21" cy="38" r="3.4" fill="#E08E0B" fill-opacity="0.5"/>
    <circle cx="32" cy="49" r="2.5" fill="#E08E0B" fill-opacity="0.5"/>
    <path d="M50 10l1.8 4.7 4.7 1.8-4.7 1.8L50 23l-1.8-4.7-4.7-1.8 4.7-1.8z" fill="#8EA6FF"/>
  `,
  week: `
    <path d="M37 24L62 56H18z" fill="#7D8FF0"/>
    <path d="M24 14L49 56H3a3 3 0 0 1-1-3z" fill="#4F6BF0"/>
    <path d="M24 14l9.5 16-5 3.5-4.5-4-4.5 4-5-3z" fill="#FFFFFF"/>
    <path d="M24 16V4" stroke="#7D8799" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M25 3.5l12 4-12 4z" fill="#F2798D"/>
  `,
  language: `
    <path d="M12 5h22a8 8 0 0 1 8 8v15a8 8 0 0 1-8 8H20l-9 8v-8.1A8 8 0 0 1 4 28V13a8 8 0 0 1 8-8z" fill="#4F6BF0"/>
    <path d="M16.5 28L23 13l6.5 15M19 23.5h8" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M34 24h18a8 8 0 0 1 8 8v13a8 8 0 0 1-7 7.9V61l-9-8H34a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z" fill="#FBBF24"/>
    <path d="M34 32.5h18M46 32.5V46M37 38c6-1 7 7 1 7-2 0-3-0.8-3.5-2M41.5 40.5H46" fill="none" stroke="#0E141B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  `,
};

export type StickerName = keyof typeof ART;

export const COIN_STICKERS: Record<Currency, StickerName> = {
  mind: "book",
  health: "water",
  strength: "gym",
  charisma: "call",
};

export const isSticker = (name: string): name is StickerName => name in ART;

export const stickerXml = (name: StickerName) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${ART[name]}</svg>`;
