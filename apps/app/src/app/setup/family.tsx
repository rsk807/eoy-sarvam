import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { ContactList, initialOf, togglePerson } from "@/contact-picker";
import { TYPE, useGoBack } from "@/design";
import { tagOf } from "@/family";
import { Pop } from "@/motion";
import { CALL_MINUTES } from "@/rewards";
import { SearchBox } from "@/search-box";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { SetupTitle, StepHeader } from "@/setup";
import { Button, SafeArea } from "@/ui";

function Picked({ person }: { person: FamilyMember }) {
  const { t } = useTranslation();
  const { name } = person;
  const tag = tagOf(person);
  return (
    <Pop className="w-16 items-center gap-1">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-charisma-soft">
        <Text allowFontScaling={false} className="font-headline text-[22px] leading-7 text-charisma">
          {initialOf(name)}
        </Text>
      </View>
      <Text numberOfLines={1} className={`text-ink ${TYPE.note}`}>
        {name.trim().split(/\s+/)[0]}
      </Text>
      {tag === undefined ? null : (
        <Text numberOfLines={1} className="font-note text-[12px] leading-4 text-ink-soft">
          {t(`setup.${tag}`)}
        </Text>
      )}
    </Pop>
  );
}

/** A step of setup. The call screen opens it too, as /family, to change who is in it. */
export default function FamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goBack = useGoBack();
  const { family, saveFamily, onboarded } = useSettings();
  const [picked, setPicked] = useState(family);
  const [search, setSearch] = useState("");
  const next = () => router.navigate("/setup/ready");

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 px-5 py-6">
        <View className="gap-4 pb-4">
          <StepHeader
            step={onboarded ? undefined : 4}
            onBack={goBack}
            onSkip={onboarded ? undefined : next}
          />
          <View className="gap-3 pt-4">
            <SetupTitle
              title={t("setup.familyTitle")}
              text={t("setup.familyNote", { count: CALL_MINUTES, coin: t("coins.charisma") })}
            />
            <SearchBox
              label={t("setup.searchContacts")}
              placeholder={t("setup.searchContacts")}
              value={search}
              onChange={setSearch}
            />
            {picked.length > 0 ? (
              <View className="flex-row flex-wrap gap-3">
                {picked.map((person) => (
                  <Picked key={person.id} person={person} />
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <ContactList
          search={search}
          picked={picked}
          onToggle={(person) => setPicked(togglePerson(picked, person))}
        />

        <View className="gap-3 pb-2 pt-4">
          <Text className={`text-center text-ink-soft ${TYPE.note}`}>{t("setup.contactsStay")}</Text>
          <Button
            title={t(onboarded ? "calls.save" : "setup.finish")}
            onPress={() => {
              saveFamily(picked);
              if (onboarded) {
                goBack();
              } else {
                next();
              }
            }}
          />
        </View>
      </View>
    </SafeArea>
  );
}
