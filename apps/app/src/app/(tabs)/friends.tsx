import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useFriends } from "@/friends";
import { FriendsView, hasNobody } from "@/friends-view";
import { RanksView } from "@/ranks-view";
import { useSlide } from "@/sliding-pill";
import { TitleSwitch } from "@/title-switch";

/** Friends and ranks share a tab, and its title switches between them. */
export default function FriendsTab() {
  const { t } = useTranslation();
  const { data } = useFriends();
  // Ranks come first until there is somebody to show. Only on opening, so a new request never swaps the page.
  const [ranksFirst] = useState(data !== undefined && hasNobody(data));
  const [slot, setSlot] = useState(ranksFirst ? 1 : 0);
  // Kept here, because each page draws the title again.
  const position = useSlide(slot);
  const title = (
    <TitleSwitch
      titles={[t("friends.title"), t("ranks.title")]}
      selected={slot}
      position={position}
      onChange={setSlot}
    />
  );
  return slot === 0 ? <FriendsView title={title} /> : <RanksView title={title} />;
}
