import { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { useLastCalled } from "@/calls";
import { SwipeHint, SwipeableContact, phoneText, useContactEditor } from "@/contact-editor";
import { ContactList, ContactSearch, initialOf, togglePerson } from "@/contact-picker";
import { Page, PageHeader, RoundButton, TYPE, useGoBack } from "@/design";
import { tagOf } from "@/family";
import { FlatButton, HeaderButton } from "@/flat-button";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { Sheet } from "@/sheet";
import { Icon } from "@/ui";

const AVATARS = [
  { box: "bg-charisma-soft", text: "text-charisma" },
  { box: "bg-mind-soft", text: "text-mind" },
] as const;

function FamilyCard({
  person,
  index,
  lastCall,
  onEdit,
}: {
  person: FamilyMember;
  index: number;
  lastCall: string | undefined;
  onEdit: () => void;
}) {
  const tag = tagOf(person);
  const avatar = index % 2 === 0 ? AVATARS[0] : AVATARS[1];
  return (
    <View className="flex-row items-center gap-3.5 rounded-2xl border border-line bg-card p-4">
      <View className={`h-12 w-12 items-center justify-center rounded-full ${avatar.box}`}>
        <Text className={`font-headline text-[18px] leading-7 ${avatar.text}`}>{initialOf(person.name)}</Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-label text-[16px] leading-6 text-ink">
          {person.name}
        </Text>
        <Text className="mt-0.5 font-code-soft text-[12px] leading-4 text-ink-soft">
          {phoneText(person.phone)}
        </Text>
        {lastCall ? (
          <Text className="mt-0.5 font-body text-[12px] leading-4 text-ink-soft">Last called {lastCall}</Text>
        ) : null}
        {tag ? (
          <View className="mt-2 self-start rounded-full bg-charisma-soft px-2.5 py-1">
            <Text numberOfLines={1} className={`text-charisma ${TYPE.label}`}>
              {tag}
            </Text>
          </View>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${person.name}`}
        hitSlop={6}
        onPress={onEdit}
        className="h-9 w-9 items-center justify-center rounded-full border border-line bg-sand active:opacity-70"
      >
        <Icon name="pencil" size={18} color="#5A6070" />
      </Pressable>
    </View>
  );
}

function AddContactSheet({ onClose }: { onClose: () => void }) {
  const { family, saveFamily } = useSettings();
  const [search, setSearch] = useState("");
  const { height } = useWindowDimensions();
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <View className="flex-row items-center justify-between">
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          Add Contact
        </Text>
        <RoundButton icon="x" label="Close" size={40} onPress={onClose} />
      </View>
      <ContactSearch value={search} onChange={setSearch} />
      <View style={{ height: height * 0.38 }}>
        <ContactList
          search={search}
          picked={family}
          onToggle={(person) => saveFamily(togglePerson(family, person))}
        />
      </View>
    </Sheet>
  );
}

export default function EditFamilyScreen() {
  const goBack = useGoBack();
  const family = useSettings((settings) => settings.family);
  const editor = useContactEditor();
  const lastCalled = useLastCalled(family);
  const [adding, setAdding] = useState(false);

  return (
    <Page
      gap={20}
      footer={
        <View className="pb-2">
          <FlatButton title="Done" onPress={goBack} />
        </View>
      }
    >
      <PageHeader
        title="Family Contacts"
        centered
        right={<HeaderButton title="+ Add Contact" onPress={() => setAdding(true)} />}
      />
      <View className="flex-row items-center gap-3 rounded-2xl border border-charisma/30 bg-charisma-soft px-4 py-3.5">
        <Icon name="phone" color="#6D28D9" />
        <Text className="flex-1 font-strong text-[12px] leading-4 text-ink">
          {CALL_MINUTES}+ min call earns {CALL_REWARD} Charisma
        </Text>
      </View>
      {family.length > 0 ? (
        <View className="gap-3">
          {family.map((person, index) => (
            <SwipeableContact
              key={person.id}
              name={person.name}
              onEdit={() => editor.edit(person)}
              onRemove={() => editor.remove(person)}
            >
              <FamilyCard
                person={person}
                index={index}
                lastCall={lastCalled?.[person.id]}
                onEdit={() => editor.edit(person)}
              />
            </SwipeableContact>
          ))}
          <SwipeHint />
        </View>
      ) : (
        <Text className={`py-8 text-center text-ink-soft ${TYPE.body}`}>
          Nobody here yet. Add someone you like to call.
        </Text>
      )}
      {editor.sheet}
      {adding ? <AddContactSheet onClose={() => setAdding(false)} /> : null}
    </Page>
  );
}
