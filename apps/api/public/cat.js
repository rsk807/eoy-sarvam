/* The Dopify cat, drawn from the same paths as the app. */
const BODY =
  '<defs><linearGradient id="scarf" gradientUnits="userSpaceOnUse" x1="330" y1="715" x2="570" y2="860"><stop offset="0" stop-color="%light%"/><stop offset="0.5" stop-color="%middle%"/><stop offset="1" stop-color="%deep%"/></linearGradient><linearGradient id="knot" gradientUnits="userSpaceOnUse" x1="210" y1="705" x2="315" y2="755"><stop offset="0" stop-color="%light%"/><stop offset="1" stop-color="%middle%"/></linearGradient><linearGradient id="fold" gradientUnits="userSpaceOnUse" x1="260" y1="728" x2="328" y2="728"><stop offset="0" stop-color="%middle%"/><stop offset="1" stop-color="%shadow%"/></linearGradient></defs><path d="M300 698L340 708L326 722Z" fill="%back%"/><path d="M326 717C305 700 280 692 253 692C225 692 206 702 206 719C206 745 242 780 289 779L332 738Z" fill="url(#knot)"/><path d="M260 728C275 723 294 724 313 727C314 720 317 715 321 713L334 718V738L316 750L313 742C295 740 275 735 260 728Z" fill="url(#fold)"/><path d="M329 737C285 775 255 825 243 875V892H686C681 865 676 842 670 821L655 674L560 720Z" fill="#F7F7F9"/><path d="M389 825C378 845 370 866 366 892H385C387 866 390 847 393 829C394 823 391 821 389 825Z" fill="#C3C5C4"/><path d="M328 738C350 785 440 860 530 887H575C615 850 645 780 652 700L560 800Z" fill="#DEDEE0"/><path d="M337 710C440 722 545 700 643 656C652 658 656 667 655 678C647 750 607 822 569 859C561 870 545 871 525 867C460 848 385 790 332 742C323 731 325 716 337 710Z" fill="url(#scarf)"/><path d="M490 723L538 716C566 715 584 738 584 763C584 785 570 802 550 807L497 819.5Q493.5 820 492.5 816L490 797C490 782 500 776 514 764L533 785C550 782 560 775 560 760C559 747 548 739 535 740L492 745.5Q488 746 487.5 742L486.5 728Q486.5 724 490 723Z" fill="#FFFFFF"/><path d="M517 748.5L548 761.5Q552 764 549 767L520 796.5Q517.5 798.5 517 795L513.5 752Q513.5 747.5 517 748.5Z" fill="%light%"/>';
const HEAD =
  '<defs><linearGradient id="left" gradientUnits="userSpaceOnUse" x1="215" y1="420" x2="330" y2="395"><stop offset="0" stop-color="#66CC18"/><stop offset="1" stop-color="#38A008"/></linearGradient><linearGradient id="right" gradientUnits="userSpaceOnUse" x1="545" y1="350" x2="640" y2="320"><stop offset="0" stop-color="#40AB0B"/><stop offset="1" stop-color="#64CB16"/></linearGradient></defs><path d="M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z" fill="#FAFAFC"/><path d="M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z" fill="url(#left)"/><path d="M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z" fill="url(#right)"/><g fill="#0E141B"><path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z"/><path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z"/><path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z"/><path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z"/></g>';
const ARM =
  '<path d="M640 690C685 641 703 603 720 562C730 537 750 521 778 521C812 521 840 548 840 588C840 665 745 775 670 821L590 800Z" fill="#F7F7F9"/><ellipse cx="753" cy="564.5" rx="12.5" ry="15" fill="#58C211"/><ellipse cx="788.5" cy="568.5" rx="13.3" ry="16" fill="#58C211"/><ellipse cx="811" cy="595.7" rx="12" ry="14.2" fill="#58C211"/><path d="M765 586.5C782 586.5 794 600 794 618C794 630 788 639 779 639C770 639 763 631 742 623C737 620 735 615 735 610C736 597 750 586.5 765 586.5Z" fill="#58C211"/>';
const BOOK =
  '<path d="M250 800Q350 752 448 800V920Q350 876 250 920Z" fill="#FFFFFF" stroke="#8EA6FF" stroke-width="13" stroke-linejoin="round"/><path d="M646 800Q546 752 448 800V920Q546 876 646 920Z" fill="#FFFFFF" stroke="#8EA6FF" stroke-width="13" stroke-linejoin="round"/><path d="M286 826Q350 804 414 828M286 856Q350 834 414 858M482 828Q546 804 610 826M482 858Q546 834 610 856" fill="none" stroke="#B9C3D6" stroke-width="8" stroke-linecap="round"/>';
const LAUGH =
  '<path d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 533 512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536C497 535 488 530 488 524Z" fill="#0E141B"/><path d="M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z" fill="#F2798D"/>';
const QUIET =
  '<path d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 534 509 536C498 535 488 530 488 524Z" fill="#0E141B"/><path d="M466 560C480 574 502 568 510 542C520 562 544 562 555 545" fill="none" stroke="#0E141B" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>';
const LEFT_EYE =
  '<path d="M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z" fill="#0E141B"/><ellipse cx="407.5" cy="504.5" rx="10.8" ry="13" fill="#FFFFFF"/>';
const RIGHT_EYE =
  '<path d="M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z" fill="#0E141B"/><ellipse cx="562.7" cy="466" rx="9.8" ry="13" fill="#FFFFFF"/>';
const LEFT_SHUT =
  '<path d="M334 552C344 502 414 488 440 532" fill="none" stroke="#0E141B" stroke-width="19" stroke-linecap="round"/>';
const RIGHT_SHUT =
  '<path d="M546 498C552 446 616 434 640 478" fill="none" stroke="#0E141B" stroke-width="19" stroke-linecap="round"/>';
const GLASSES =
  ' <path d="M314 538l-70-8M664 470l30-14M456 510q28-24 62-12" fill="none" stroke="#0E141B" stroke-width="13" stroke-linecap="round"/> <circle cx="385" cy="525" r="74" fill="#8EA6FF" fill-opacity="0.2" stroke="#0E141B" stroke-width="15"/> <circle cx="592" cy="482" r="74" fill="#8EA6FF" fill-opacity="0.2" stroke="#0E141B" stroke-width="15"/> <path d="M344 494q12-18 30-22M552 450q12-18 30-22" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/> ';
const HELD = {
  glass:
    '<path d="M716 372H862L842 556Q840 572 824 572H754Q738 572 736 556Z" fill="#FFFFFF" fill-opacity="0.34" stroke="#FFFFFF" stroke-width="9" stroke-linejoin="round"/><path d="M728 440Q760 424 790 440T850 440L838 550Q836 562 824 562H756Q742 562 740 550Z" fill="#5FD3F3"/>',
  dumbbell:
    '<rect x="640" y="548" width="290" height="22" rx="11" fill="#8B94A5"/><rect x="630" y="488" width="44" height="142" rx="16" fill="#E3E8F1"/><rect x="600" y="512" width="34" height="94" rx="14" fill="#FBBF24"/><rect x="896" y="488" width="44" height="142" rx="16" fill="#E3E8F1"/><rect x="936" y="512" width="34" height="94" rx="14" fill="#FBBF24"/>',
  phone:
    '<rect x="716" y="350" width="136" height="236" rx="26" fill="#111318" stroke="#FFFFFF" stroke-width="7"/><path d="M784 500c-40-30-46-52-32-68 12-13 26-7 32 6 6-13 20-19 32-6 14 16 8 38-32 68z" fill="#F2798D"/>',
};
const SCARVES = {
  green: { light: "#6EDA1A", middle: "#5AC611", deep: "#50BB0C", shadow: "#2D980B", back: "#1C5E12" },
  red: { light: "#FF7A5C", middle: "#F0452B", deep: "#E33A21", shadow: "#B02A15", back: "#76190B" },
};
const VIEW = { full: "80 160 900 735", head: "169 186 560 560" };
let drawn = 0;

/** eyes: open, happy or wink. arm: wave, up, down or stop. holds: book, glass, dumbbell or phone. */
export const cat = ({
  eyes = "open",
  smile = true,
  arm = "wave",
  holds,
  glasses = false,
  scarf = "green",
  crop = "full",
} = {}) => {
  const id = `cat${++drawn}`;
  const open = { open: LEFT_EYE + RIGHT_EYE, wink: LEFT_EYE, happy: "" }[eyes];
  const shut = { open: "", wink: RIGHT_SHUT, happy: LEFT_SHUT + RIGHT_SHUT }[eyes];
  const body = BODY.replaceAll(/%(\w+)%/g, (_, part) => SCARVES[scarf][part]);
  const rest = crop === "head" ? "" : `<g class="cat-arm ${arm}">${HELD[holds] ?? ""}${ARM}</g>${body}`;
  const head = `<g class="cat-head">${HEAD}${smile ? LAUGH : QUIET}${shut}<g class="cat-lids">${open}</g>${glasses ? GLASSES : ""}</g>`;
  return `<svg class="cat" viewBox="${VIEW[crop]}" aria-hidden="true"><g class="cat-all">${rest}${head}${holds === "book" ? BOOK : ""}</g></svg>`
    .replaceAll(/id="(\w+)"/g, `id="${id}$1"`)
    .replaceAll(/url\(#(\w+)\)/g, `url(#${id}$1)`);
};
