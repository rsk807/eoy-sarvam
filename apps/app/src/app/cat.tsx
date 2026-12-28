import { NotificationFeedbackType, notificationAsync, selectionAsync } from "expo-haptics";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { BuyButton, Price, useCostText } from "@/buy-button";
import { CAT_RATIO, Cat } from "@/cat";
import { PLACES } from "@/cat-clothes";
import type { Outfit, Place } from "@/cat-clothes";
import { Sky } from "@/chai-art";
import { BackButton, RoundButton, TYPE, useGoBack } from "@/design";
import { CURRENCIES, messageOf, useBuyClothes } from "@/me";
import type { Currency, Me } from "@/me";
import { MeGate } from "@/me-gate";
import { useSettings } from "@/settings";
import { Button, ErrorText, SafeArea } from "@/ui";

type Item = NonNullable<Me["clothes"]>["shop"][number];

/** How far down the cat each place is. */
const HEIGHTS: Record<Place, number> = { hat: 0.16, face: 0.45, neck: 0.8 };
const NOTHING = { hat: "cat.noHat", face: "cat.bareFace", neck: "cat.green" } as const;

const sumOf = (items: Array<Item>, coin: Currency) =>
  items.reduce((sum, { currency, price }) => (currency === coin ? sum + price : sum), 0);

const costOf = (amountOf: (coin: Currency) => number) =>
  CURRENCIES.map((currency) => ({ currency, amount: amountOf(currency) })).filter(({ amount }) => amount > 0);

function Wardrobe({ me }: { me: Me }) {
  const { t } = useTranslation();
  const leave = useGoBack();
  const { outfit, setOutfit } = useSettings();
  const [tried, setTried] = useState<Outfit>(outfit);
  const [hops, setHops] = useState(0);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const buy = useBuyClothes();
  const { shop, owned } = me.clothes ?? { shop: [], owned: [] };

  const inPlace = (place: Place) => shop.find(({ id }) => id === tried[place]);
  const chosen = PLACES.flatMap((place) => inPlace(place) ?? []);
  const unpaid = chosen.filter(({ id }) => !owned.includes(id));
  const costText = useCostText();
  const missing = costOf((coin) => sumOf(unpaid, coin) - me.balances[coin]);
  const changed = PLACES.some((place) => tried[place] !== outfit[place]);

  const turn = (place: Place, by: 1 | -1) => {
    const choices: Array<string | undefined> = [
      undefined,
      ...shop.filter((item) => item.place === place).map(({ id }) => id),
    ];
    const next = choices.at((choices.indexOf(tried[place]) + by) % choices.length);
    void selectionAsync();
    setTried({ ...tried, [place]: next });
    setHops(hops + 1);
    buy.reset();
  };
  const wear = () => {
    setOutfit(tried);
    void notificationAsync(NotificationFeedbackType.Success);
  };
  const press = () => {
    if (unpaid.length > 0) {
      buy.mutate(
        { ids: unpaid.map(({ id }) => id), expectedCost: unpaid.reduce((sum, { price }) => sum + price, 0) },
        {
          onSuccess: () => {
            wear();
            setHops(hops + 1);
          },
        },
      );
      return;
    }
    if (changed) {
      wear();
    }
    leave();
  };

  const cat = Math.min(space.width - 112, space.height / CAT_RATIO);
  const catHeight = cat * CAT_RATIO;
  return (
    <>
      <View className="flex-1" onLayout={({ nativeEvent }) => setSpace(nativeEvent.layout)}>
        {cat > 0 ? (
          <View className="absolute" style={{ left: (space.width - cat) / 2, bottom: 0 }}>
            <Cat
              width={cat}
              hops={hops}
              outfit={tried}
              eyes={!changed && unpaid.length === 0 && hops > 0 ? "happy" : "open"}
            />
          </View>
        ) : null}
        {PLACES.map((place) => (
          <View
            key={place}
            pointerEvents="box-none"
            className="absolute inset-x-3 flex-row justify-between"
            style={{ top: space.height - catHeight * (1 - HEIGHTS[place]) - 24 }}
          >
            <RoundButton
              icon="chevron-left"
              label={t("cat.previous", { part: t(`cat.${place}`) })}
              onPress={() => turn(place, -1)}
            />
            <RoundButton
              icon="chevron-right"
              label={t("cat.next", { part: t(`cat.${place}`) })}
              onPress={() => turn(place, 1)}
            />
          </View>
        ))}
      </View>
      <SafeArea edges={["bottom"]} className="border-t-[14px] border-wood bg-wood-deep">
        <ScrollView className="grow-0" contentContainerClassName="gap-4 px-5 pb-5 pt-4">
          <View className="gap-2" accessibilityLiveRegion="polite">
            {PLACES.map((place) => {
              const item = inPlace(place);
              return (
                <View key={place} className="min-h-[24px] flex-row items-center justify-between gap-3">
                  <Text className={`shrink text-ink ${TYPE.title}`}>
                    {t(item ? `cat.${item.id}` : NOTHING[place])}
                  </Text>
                  {item && !owned.includes(item.id) ? (
                    <Price currency={item.currency} amount={item.price} />
                  ) : (
                    <Text className={`text-ink ${TYPE.note}`}>{t("cat.yours")}</Text>
                  )}
                </View>
              );
            })}
          </View>
          {buy.isError ? <ErrorText>{messageOf(buy.error, t)}</ErrorText> : null}
          {missing.length > 0 ? (
            <View className="min-h-[59px] items-center justify-center rounded-[20px] bg-wood px-6 py-3">
              <Text className={`text-center text-ink ${TYPE.title}`}>
                {t("cat.missing", { price: costText(missing) })}
              </Text>
            </View>
          ) : unpaid.length > 0 ? (
            <BuyButton cost={costOf((coin) => sumOf(unpaid, coin))} busy={buy.isPending} onPress={press} />
          ) : (
            <Button title={t(changed ? "cat.wear" : "common.done")} onPress={press} />
          )}
          <View className="flex-row justify-around rounded-full bg-card px-3 py-2.5">
            {CURRENCIES.map((coin) => (
              <View
                key={coin}
                accessible
                accessibilityLabel={t("profile.balance", {
                  count: me.balances[coin],
                  coin: t(`coins.${coin}`),
                })}
              >
                <Price currency={coin} amount={me.balances[coin]} />
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeArea>
    </>
  );
}

/** Where they dress their cat. It wears the outfit everywhere in the app. */
export default function CatScreen() {
  const { t } = useTranslation();
  const leave = useGoBack();
  return (
    <View className="flex-1 bg-canvas">
      <Sky />
      <SafeArea edges={["top"]} className="px-5 pt-2">
        <View className="min-h-[48px] flex-row items-center">
          <BackButton onPress={leave} />
          <Text accessibilityRole="header" className={`flex-1 pr-6 text-center text-ink ${TYPE.headline}`}>
            {t("cat.title")}
          </Text>
        </View>
      </SafeArea>
      <MeGate>{(me) => <Wardrobe me={me} />}</MeGate>
    </View>
  );
}
