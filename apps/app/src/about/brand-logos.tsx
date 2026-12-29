import { View } from "react-native";
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Stop } from "react-native-svg";

import { useColor } from "@/colors";

// Official GitHub Invertocat mark (Simple Icons, CC0).
const GITHUB_MARK =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

/** Official GitHub Invertocat logo, sized to match other row icons. */
export function GitHubLogo() {
  const glyphColor = useColor("ink");
  return (
    <View className="w-8 items-center justify-center">
      <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
        <Path d={GITHUB_MARK} fill={glyphColor} />
      </Svg>
    </View>
  );
}

/** Official Dopify website logo (matches apps/api/public/icon.svg) cleanly framed as an app icon. */
export function WebsiteLogo() {
  return (
    <View className="h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-line">
      <Svg width={32} height={32} viewBox="128 136 745 751" accessible={false}>
        <Defs>
          <LinearGradient id="siteEarL" gradientUnits="userSpaceOnUse" x1="215" y1="420" x2="330" y2="395">
            <Stop stopColor="#66CC18" />
            <Stop offset="1" stopColor="#38A008" />
          </LinearGradient>
          <LinearGradient id="siteEarR" gradientUnits="userSpaceOnUse" x1="545" y1="350" x2="640" y2="320">
            <Stop stopColor="#40AB0B" />
            <Stop offset="1" stopColor="#64CB16" />
          </LinearGradient>
          <LinearGradient id="siteScarf" gradientUnits="userSpaceOnUse" x1="330" y1="715" x2="570" y2="860">
            <Stop stopColor="#6EDA1A" />
            <Stop offset="0.5" stopColor="#5AC611" />
            <Stop offset="1" stopColor="#50BB0C" />
          </LinearGradient>
          <LinearGradient id="siteKnot" gradientUnits="userSpaceOnUse" x1="210" y1="705" x2="315" y2="755">
            <Stop stopColor="#74DC20" />
            <Stop offset="1" stopColor="#53BF10" />
          </LinearGradient>
          <LinearGradient id="siteFold" gradientUnits="userSpaceOnUse" x1="260" y1="728" x2="328" y2="728">
            <Stop stopColor="#4DB811" />
            <Stop offset="1" stopColor="#2D980B" />
          </LinearGradient>
        </Defs>
        <Path fill="#0E141B" d="M128 136H873V887H128Z" />
        <Path fill="#1C5E12" d="M300 698L340 708L326 722Z" />
        <Path
          fill="url(#siteKnot)"
          d="M326 717C305 700 280 692 253 692C225 692 206 702 206 719C206 745 242 780 289 779L332 738Z"
        />
        <Path
          fill="url(#siteFold)"
          d="M260 728C275 723 294 724 313 727C314 720 317 715 321 713L334 718V738L316 750L313 742C295 740 275 735 260 728Z"
        />
        <Path
          fill="#F7F7F9"
          d="M329 737C285 775 255 825 243 875V890H685C681 865 676 842 670 821C745 775 840 665 840 588C840 548 812 521 778 521C750 521 730 537 720 562C703 603 685 641 655 674L560 720Z"
        />
        <Path
          fill="#C3C5C4"
          d="M389 825C378 845 370 866 366 890H385C387 866 390 847 393 829C394 823 391 821 389 825Z"
        />
        <Path fill="#DEDEE0" d="M328 738C350 785 440 860 530 887H575C615 850 645 780 652 700L560 800Z" />
        <Path
          fill="url(#siteScarf)"
          d="M337 710C440 722 545 700 643 656C652 658 656 667 655 678C647 750 607 822 569 859C561 870 545 871 525 867C460 848 385 790 332 742C323 731 325 716 337 710Z"
        />
        <Path
          fill="#FFFFFF"
          d="M490 723L538 716C566 715 584 738 584 763C584 785 570 802 550 807L497 819.5Q493.5 820 492.5 816L490 797C490 782 500 776 514 764L533 785C550 782 560 775 560 760C559 747 548 739 535 740L492 745.5Q488 746 487.5 742L486.5 728Q486.5 724 490 723Z"
        />
        <Path
          fill="#74DB1D"
          d="M517 748.5L548 761.5Q552 764 549 767L520 796.5Q517.5 798.5 517 795L513.5 752Q513.5 747.5 517 748.5Z"
        />
        <Path
          fill="#FAFAFC"
          d="M225 294C270 294 335 324 390 367C415 356 440 350 468 349C500 285 560 220 612 220C650 220 690 345 685 457C706 480 717 504 717 530C717 580 685 625 643 656C545 700 440 722 337 710C275 699 226 650 226 592Q226 575 231 560C197 510 181 450 181 395C182 340 193 294 225 294Z"
        />
        <Path
          fill="url(#siteEarL)"
          d="M238 338C265 338 305 363 334 395C295 422 263 468 245 516C227 487 215 445 215 402C215 365 222 338 238 338Z"
        />
        <Path
          fill="url(#siteEarR)"
          d="M611 268.5C632 268 662 352 659 428C627 394 590 368 543 353.5C560 308 592 270 611 268.5Z"
        />
        <Path
          fill="#0E141B"
          d="M352 576C336 562 327 543 327 524C328 490 350 468 378 468C412 468 440 505 440 541C440 565 428 579 411 579C390 579 372 552 372 525C372 500 384 486 398 484C392 481 387 480 382 480C356 480 339 505 339 532C339 550 344 565 352 576Z"
        />
        <Ellipse
          fill="#FFFFFF"
          cx={407.5}
          cy={504.5}
          rx={10.8}
          ry={13}
          rotation={-22}
          origin="407.5, 504.5"
        />
        <Path
          fill="#0E141B"
          d="M633 520C637 512 639 504 639 495C636 460 610 424 580 424C558 424 544 444 544 470C544 505 566 539 588 539C602 539 611 526 611 506C610 476 590 443 562 443C567 438 573 436 581 436C607 437 634 475 633 520Z"
        />
        <Ellipse fill="#FFFFFF" cx={562.7} cy={466} rx={9.8} ry={13} rotation={-6} origin="562.7, 466" />
        <G fill="#0E141B">
          <Path d="M646 531C658 521 678 512 698 511.5C706 512 706 521 699 521.5C682 521 666 526 652 535C647 537 643 534 646 531Z" />
          <Path d="M648 553C665 550 682 552 695 559C701 562 698 570 692 568C679 562 664 560 648 560.5C643 560 643 554 648 553Z" />
          <Path d="M341 590C315 586 288 589 264 600C257 604 262 612 268 609C290 600 314 598 341 598C347 598 347 591 341 590Z" />
          <Path d="M352 614C328 618 304 629 287 646C282 652 289 658 295 653C312 638 331 628 354 621C359 619 358 614 352 614Z" />
          <Path d="M488 524C488 516 503 513 514 513C522 513 524 518 522 523C520 529 516 533 512 535L513 543C524 552 535 554 545 551C549 549 551 546 553 543C555 540 559 542 558 547C558 550 555 552 553.5 553C554 570 552 588 548 602L480 600C473 588 469 578 466 569C462 567 459 565 459 561C460 558 463 557 467 560C476 565 486 565 495 561C502 557 507 551 509 544L507 536C497 535 488 530 488 524Z" />
        </G>
        <Path
          fill="#F2798D"
          d="M480 600C490 584 500 579.5 512 579.5C527 580 541 590 548 602C542 620 533 628 518 628C503 627 489 614 480 600Z"
        />
        <G fill="#58C211">
          <Ellipse cx={753} cy={564.5} rx={12.5} ry={15} rotation={14} origin="753, 564.5" />
          <Ellipse cx={788.5} cy={568.5} rx={13.3} ry={16} rotation={18} origin="788.5, 568.5" />
          <Ellipse cx={811} cy={595.7} rx={12} ry={14.2} rotation={18} origin="811, 595.7" />
          <Path d="M765 586.5C782 586.5 794 600 794 618C794 630 788 639 779 639C770 639 763 631 742 623C737 620 735 615 735 610C736 597 750 586.5 765 586.5Z" />
        </G>
        <G fill="#93EC2F">
          <Path d="M728.5 309.5L713 361A12 12 0 0 0 735 372L761 325C768 312 757 298 744 298C735 298 730 303 728.5 309.5Z" />
          <Path d="M795 348L751.5 386.5A11.7 11.7 0 0 0 765 405.5L814 377A17.3 17.3 0 0 0 795 348Z" />
          <Path d="M770 424L811 420A14.4 14.4 0 0 1 811 448.7L770 444A10.1 10.1 0 0 1 770 424Z" />
        </G>
      </Svg>
    </View>
  );
}
