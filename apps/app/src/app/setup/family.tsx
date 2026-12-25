import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { ContactList, initialOf, togglePerson } from "@/contact-picker";
import { TYPE, useGoBack } from "@/design";
import { tagOf } from "@/family";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import { SearchBox } from "@/search-box";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { SetupTitle, StepHeader } from "@/setup";
import { Button, Icon, SafeArea } from "@/ui";

function Chip({ person }: { person: FamilyMember }) {
  const { name } = person;
  const tag = tagOf(person);
  return (
    <View className="flex-row items-center gap-2 rounded-full border-2 border-line bg-card py-1 pl-1 pr-3">
      <View className="h-7 w-7 items-center justify-center rounded-full bg-charisma-soft">
        <Text className={`text-charisma ${TYPE.label}`}>{initialOf(name)}</Text>
      </View>
      <Text className={`text-ink ${TYPE.label}`}>{name.trim().split(/\s+/)[0]}</Text>
      {tag === "" ? null : (
        <View className="rounded-full bg-charisma-soft px-2 py-1">
          <Text className={`text-ink ${TYPE.label}`}>{tag}</Text>
        </View>
      )}
    </View>
  );
}

export default function FamilyScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { family, saveFamily } = useSettings();
  const [picked, setPicked] = useState(family);
  const [search, setSearch] = useState("");
  const next = () => router.navigate("/setup/ready");

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 px-5 py-6">
        <View className="gap-4 pb-4">
          <StepHeader step={4} onBack={goBack} onSkip={next} />
          <View className="gap-3 pt-4">
            <SetupTitle
              title="Who keeps you grounded?"
              text="Pick close family members you can call during breaks to earn Charisma."
            />
            <SearchBox
              label="Search contacts"
              placeholder="Search contacts..."
              value={search}
              onChange={setSearch}
            />
            {picked.length > 0 ? (
              <View className="flex-row flex-wrap gap-2">
                {picked.map((person) => (
                  <Chip key={person.id} person={person} />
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
          <View className="flex-row items-center justify-center gap-2 rounded-full border border-charisma/30 bg-charisma-soft px-4 py-2">
            <Icon name="phone" size={18} color="#6D28D9" />
            <Text className={`text-ink ${TYPE.label}`}>
              {CALL_MINUTES}+ min call earns {CALL_REWARD} Charisma
            </Text>
          </View>
          <Button
            title="Finish Setup"
            onPress={() => {
              saveFamily(picked);
              next();
            }}
          />
        </View>
      </View>
    </SafeArea>
  );
}
