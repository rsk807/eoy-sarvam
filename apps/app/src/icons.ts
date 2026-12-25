// One import per icon, because Metro would bundle all of Lucide from its main entry.
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import AtSign from "lucide-react-native/icons/at-sign";
import BadgeCheck from "lucide-react-native/icons/badge-check";
import BatteryPlus from "lucide-react-native/icons/battery-plus";
import BellRing from "lucide-react-native/icons/bell-ring";
import BookOpen from "lucide-react-native/icons/book-open";
import ChartNoAxesCombined from "lucide-react-native/icons/chart-no-axes-combined";
import Check from "lucide-react-native/icons/check";
import CircleAlert from "lucide-react-native/icons/circle-alert";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleQuestionMark from "lucide-react-native/icons/circle-question-mark";
import CircleX from "lucide-react-native/icons/circle-x";
import Copy from "lucide-react-native/icons/copy";
import Droplet from "lucide-react-native/icons/droplet";
import Dumbbell from "lucide-react-native/icons/dumbbell";
import FingerprintPattern from "lucide-react-native/icons/fingerprint-pattern";
import Flame from "lucide-react-native/icons/flame";
import House from "lucide-react-native/icons/house";
import Laptop from "lucide-react-native/icons/laptop";
import Layers from "lucide-react-native/icons/layers";
import ListChecks from "lucide-react-native/icons/list-checks";
import LockOpen from "lucide-react-native/icons/lock-open";
import Minus from "lucide-react-native/icons/minus";
import Pause from "lucide-react-native/icons/pause";
import Phone from "lucide-react-native/icons/phone";
import Play from "lucide-react-native/icons/play";
import Plus from "lucide-react-native/icons/plus";
import Search from "lucide-react-native/icons/search";
import Shield from "lucide-react-native/icons/shield";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import ShieldUser from "lucide-react-native/icons/shield-user";
import User from "lucide-react-native/icons/user";
import UserRoundKey from "lucide-react-native/icons/user-round-key";
import X from "lucide-react-native/icons/x";

export const ICONS = {
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "at-sign": AtSign,
  "badge-check": BadgeCheck,
  "battery-plus": BatteryPlus,
  "bell-ring": BellRing,
  "book-open": BookOpen,
  "chart-no-axes-combined": ChartNoAxesCombined,
  check: Check,
  "circle-alert": CircleAlert,
  "circle-check": CircleCheck,
  "circle-question-mark": CircleQuestionMark,
  "circle-x": CircleX,
  copy: Copy,
  droplet: Droplet,
  dumbbell: Dumbbell,
  "fingerprint-pattern": FingerprintPattern,
  flame: Flame,
  house: House,
  laptop: Laptop,
  layers: Layers,
  "list-checks": ListChecks,
  "lock-open": LockOpen,
  minus: Minus,
  pause: Pause,
  phone: Phone,
  play: Play,
  plus: Plus,
  search: Search,
  shield: Shield,
  "shield-check": ShieldCheck,
  "shield-user": ShieldUser,
  user: User,
  "user-round-key": UserRoundKey,
  x: X,
};

export type IconName = keyof typeof ICONS;
