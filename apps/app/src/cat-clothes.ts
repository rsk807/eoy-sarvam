/** Drawn over the cat, in the same space as the drawing in cat.tsx. */
const ART = {
  cap: `
    <g transform="rotate(-11 450 390)">
    <path d="M322 412Q318 262 455 252Q592 262 590 412Q455 372 322 412z" fill="#2F6BFF"/>
    <path d="M455 252v128" stroke="#1d47c4" stroke-width="7"/>
    <circle cx="455" cy="252" r="12" fill="#1D47C4"/>
    <path d="M322 410Q455 346 640 400Q690 420 650 438Q490 396 322 410z" fill="#FF8A1F"/>
    <circle cx="455" cy="330" r="26" fill="#FFFFFF"/>
    <path d="M443 330l9 10 16-20" fill="none" stroke="#2f6bff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  `,
  turban: `
    <g transform="rotate(-11 450 390)">
    <path d="M300 418Q282 232 452 222Q628 232 606 418Q452 356 300 418z" fill="#F0592B"/>
    <path d="M303 402Q400 250 560 240M330 398Q470 290 604 330M302 350Q360 262 452 224" fill="none" stroke="#FFB020" stroke-width="13" stroke-linecap="round"/>
    <path d="M452 322q-20-70 4-128 28 58-4 128z" fill="#58C211"/>
    <circle cx="453" cy="330" r="24" fill="#FBBF24"/>
    <circle cx="453" cy="330" r="12" fill="#2F54EB"/>
    </g>
  `,
  santa: `
    <g transform="rotate(-11 450 390)">
    <path d="M322 398Q360 214 520 214Q640 226 660 330Q590 290 566 300L590 396Q455 350 322 398z" fill="#E5322D"/>
    <path d="M306 384Q455 330 604 382Q622 402 606 428Q455 374 308 430Q290 406 306 384z" fill="#FFFFFF"/>
    <circle cx="662" cy="344" r="32" fill="#FFFFFF"/>
    </g>
  `,
  headphones: `
    <path d="M214 556C196 300 330 250 450 246 600 240 700 330 706 470" fill="none" stroke="#2F3442" stroke-width="30" stroke-linecap="round"/>
    <g transform="rotate(-6 214 580)">
    <rect x="176" y="516" width="70" height="126" rx="34" fill="#F0592B"/>
    </g>
    <g transform="rotate(-14 706 500)">
    <rect x="672" y="430" width="70" height="126" rx="34" fill="#F0592B"/>
    </g>
  `,
  party: `
    <g transform="rotate(-10 425 360)">
    <path d="M345 372L428 170 512 372Q428 402 345 372z" fill="#F2798D"/>
    <path d="M372 306q50 22 112 2M396 246q30 14 66 2" stroke="#FFF1DC" stroke-width="16" fill="none"/>
    <circle cx="428" cy="170" r="28" fill="#FBBF24"/>
    </g>
  `,
  crown: `
    <g transform="rotate(-10 425 360)">
    <path d="M340 376l-18-128 62 50 42-78 42 78 62-50-18 128q-86 26-172 0z" fill="#FBBF24"/>
    <circle cx="426" cy="336" r="15" fill="#F0592B"/>
    <circle cx="374" cy="342" r="10" fill="#2F54EB"/>
    <circle cx="478" cy="342" r="10" fill="#2F54EB"/>
    </g>
  `,
  shades: `
    <g transform="rotate(-12 480 510)">
    <rect x="310" y="455" width="148" height="104" rx="42" fill="#0E141B"/>
    <rect x="502" y="455" width="140" height="104" rx="42" fill="#0E141B"/>
    <path d="M450 490h60M312 486l-70-14M640 486l50-14" stroke="#0E141B" stroke-width="16"/>
    <path d="M340 482l40-10M532 482l40-10" stroke="#8EA6FF" stroke-width="12" stroke-linecap="round"/>
    </g>
  `,
  /** Not in the shop. The cat puts them on to read. */
  glasses: `
    <path d="M314 538l-70-8M664 470l30-14M456 510q28-24 62-12" fill="none" stroke="#0E141B" stroke-width="13" stroke-linecap="round"/>
    <circle cx="385" cy="525" r="74" fill="#8EA6FF" fill-opacity="0.2" stroke="#0E141B" stroke-width="15"/>
    <circle cx="592" cy="482" r="74" fill="#8EA6FF" fill-opacity="0.2" stroke="#0E141B" stroke-width="15"/>
    <path d="M344 494q12-18 30-22M552 450q12-18 30-22" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
  `,
  moustache: `
    <path d="M512 552C480 536 440 546 414 574 400 590 380 586 376 566 368 606 420 626 458 606 486 592 500 578 512 572 528 576 548 578 578 576 616 572 654 562 656 518 646 536 626 538 610 530 578 514 540 526 512 552z" fill="#0E141B"/>
  `,
  mala: `
    <circle cx="322" cy="738" r="27" fill="#FBBF24"/>
    <circle cx="322" cy="738" r="12" fill="#FF9D2E"/>
    <circle cx="340" cy="771" r="27" fill="#FF9D2E"/>
    <circle cx="340" cy="771" r="12" fill="#F0592B"/>
    <circle cx="361" cy="800" r="27" fill="#FBBF24"/>
    <circle cx="361" cy="800" r="12" fill="#FF9D2E"/>
    <circle cx="384" cy="824" r="27" fill="#FF9D2E"/>
    <circle cx="384" cy="824" r="12" fill="#F0592B"/>
    <circle cx="410" cy="843" r="27" fill="#FBBF24"/>
    <circle cx="410" cy="843" r="12" fill="#FF9D2E"/>
    <circle cx="438" cy="856" r="27" fill="#FF9D2E"/>
    <circle cx="438" cy="856" r="12" fill="#F0592B"/>
    <circle cx="467" cy="863" r="27" fill="#FBBF24"/>
    <circle cx="467" cy="863" r="12" fill="#FF9D2E"/>
    <circle cx="496" cy="865" r="27" fill="#FF9D2E"/>
    <circle cx="496" cy="865" r="12" fill="#F0592B"/>
    <circle cx="525" cy="860" r="27" fill="#FBBF24"/>
    <circle cx="525" cy="860" r="12" fill="#FF9D2E"/>
    <circle cx="553" cy="849" r="27" fill="#FF9D2E"/>
    <circle cx="553" cy="849" r="12" fill="#F0592B"/>
    <circle cx="580" cy="831" r="27" fill="#FBBF24"/>
    <circle cx="580" cy="831" r="12" fill="#FF9D2E"/>
    <circle cx="605" cy="807" r="27" fill="#FF9D2E"/>
    <circle cx="605" cy="807" r="12" fill="#F0592B"/>
    <circle cx="627" cy="775" r="27" fill="#FBBF24"/>
    <circle cx="627" cy="775" r="12" fill="#FF9D2E"/>
    <circle cx="647" cy="736" r="27" fill="#FF9D2E"/>
    <circle cx="647" cy="736" r="12" fill="#F0592B"/>
    <circle cx="662" cy="690" r="27" fill="#FBBF24"/>
    <circle cx="662" cy="690" r="12" fill="#FF9D2E"/>
  `,
};
type ArtName = keyof typeof ART;
const isArt = (id: string): id is ArtName => Object.hasOwn(ART, id);

/** The colours of the scarf, from light to dark. */
const SCARVES = {
  green: { light: "#6EDA1A", middle: "#5AC611", deep: "#50BB0C", shadow: "#2D980B", back: "#1C5E12" },
  pink: { light: "#FF9BC2", middle: "#F0609A", deep: "#E34F8B", shadow: "#B93470", back: "#7A1F49" },
  blue: { light: "#7FA2FF", middle: "#4F6BF0", deep: "#435FE0", shadow: "#2F46B5", back: "#1E2F80" },
  red: { light: "#FF7A5C", middle: "#F0452B", deep: "#E33A21", shadow: "#B02A15", back: "#76190B" },
};
export type Scarf = (typeof SCARVES)["green"];
const isScarf = (id: string): id is keyof typeof SCARVES => Object.hasOwn(SCARVES, id);

/** From top to bottom. The cat wears one thing in each place. */
export const PLACES = ["hat", "face", "neck"] as const;
export type Place = (typeof PLACES)[number];
/** The ids come from the API. One that this version cannot draw yet shows nothing. */
export type Outfit = Partial<Record<Place, string>>;

export const scarfOf = ({ neck }: Outfit) => SCARVES[neck !== undefined && isScarf(neck) ? neck : "green"];

/** What to draw over the cat. The mala lies on the chest, and the rest goes over the head. */
export const clothesXml = (ids: Array<string | undefined>, viewBox: string) => {
  const parts = ids.flatMap((id) => (id !== undefined && isArt(id) ? [ART[id]] : []));
  return parts.length > 0
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${parts.join("")}</svg>`
    : undefined;
};
