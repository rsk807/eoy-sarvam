import { SvgXml } from "react-native-svg";

import { stickerXml } from "@/sticker-art";
import type { StickerName } from "@/sticker-art";

/** A thing from the cat's shelf. It has its own colours, the same in both themes. */
export function Sticker({ name, size }: { name: StickerName; size: number }) {
  return <SvgXml xml={stickerXml(name)} width={size} height={size} />;
}
