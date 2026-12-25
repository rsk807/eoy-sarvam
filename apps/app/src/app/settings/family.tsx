import { parsePhoneNumberFromString } from "libphonenumber-js";
import { useState } from "react";
import { Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";

import { useLastCalled } from "@/calls";
import { ContactList, ContactSearch, initialOf, togglePerson } from "@/contact-picker";
import { Page, PageHeader, RoundButton, TYPE, useGoBack } from "@/design";
import { MAX_TAG_LENGTH, TAG_IDEAS, tagOf } from "@/family";
import { FlatButton, HeaderButton } from "@/flat-button";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { Sheet } from "@/sheet";
import { Button, Icon } from "@/ui";

const AVATARS = [
  { box: "bg-charisma-soft", text: "text-charisma" },
  { box: "bg-mind-soft", text: "text-mind" },
] as const;

const phoneText = (phone: string) => parsePhoneNumberFromString(phone, "IN")?.formatInternational() ?? phone;

function FamilyCard({
  person,
  index,
  lastCall,
  onTag,
  onRemove,
}: {
  person: FamilyMember;
  index: number;
  lastCall: string | undefined;
  onTag: () => void;
  onRemove: () => void;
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            tag ? `Change the tag ${tag} for ${person.name}` : `Add a tag for ${person.name}`
          }
          hitSlop={{ top: 8, bottom: 14, left: 14, right: 14 }}
          onPress={onTag}
          className={`mt-2 flex-row items-center gap-1.5 self-start rounded-full border px-2.5 py-1 active:opacity-70 ${tag ? "border-charisma/20 bg-charisma-soft" : "border-line bg-sand"}`}
        >
          <Icon name={tag ? "pencil" : "plus"} size={12} color={tag ? "#6D28D9" : "#5A6070"} />
          <Text numberOfLines={1} className={`${tag ? "text-charisma" : "text-ink-soft"} ${TYPE.label}`}>
            {tag || "Add tag"}
          </Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${person.name}`}
        hitSlop={6}
        onPress={onRemove}
        className="h-9 w-9 items-center justify-center rounded-full border border-line bg-sand active:opacity-70"
      >
        <Icon name="trash-2" size={18} color="#5A6070" />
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

function TagSheet({
  person,
  onSave,
  onClose,
}: {
  person: FamilyMember;
  onSave: (tag: string) => void;
  onClose: () => void;
}) {
  const [tag, setTag] = useState(tagOf(person));
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Tag this contact
          </Text>
          <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
            {person.name} · {phoneText(person.phone)}
          </Text>
        </View>
        <RoundButton icon="x" label="Close" size={40} onPress={onClose} />
      </View>
      <View className="min-h-[52px] flex-row items-center gap-2 rounded-2xl border-2 border-line bg-canvas px-4">
        <TextInput
          value={tag}
          onChangeText={setTag}
          maxLength={MAX_TAG_LENGTH}
          placeholder="Mom, Nani, Best friend"
          placeholderTextColor="#5A6070"
          accessibilityLabel="Tag"
          returnKeyType="done"
          onSubmitEditing={() => onSave(tag.trim())}
          className="flex-1 p-0 font-note text-[15px] text-ink"
        />
        <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
          {tag.length}/{MAX_TAG_LENGTH}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2">
        {TAG_IDEAS.map((idea) => {
          const selected = idea === tag.trim();
          return (
            <Pressable
              key={idea}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => setTag(idea)}
              className={`h-9 justify-center rounded-full border px-3.5 active:opacity-70 ${selected ? "border-charisma bg-charisma-soft" : "border-line bg-card"}`}
            >
              <Text className={`${selected ? "text-charisma" : "text-ink"} ${TYPE.label}`}>{idea}</Text>
            </Pressable>
          );
        })}
      </View>
      <Button title={tag.trim() ? "Save tag" : "Save without a tag"} onPress={() => onSave(tag.trim())} />
    </Sheet>
  );
}

export default function EditFamilyScreen() {
  const goBack = useGoBack();
  const { family, saveFamily } = useSettings();
  const lastCalled = useLastCalled(family);
  const [adding, setAdding] = useState(false);
  const [tagging, setTagging] = useState<FamilyMember>();

  const saveTag = (id: string, tag: string) => {
    saveFamily(family.map((person) => (person.id === id ? { ...person, tag } : person)));
    setTagging(undefined);
  };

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
            <FamilyCard
              key={person.id}
              person={person}
              index={index}
              lastCall={lastCalled?.[person.id]}
              onTag={() => setTagging(person)}
              onRemove={() => saveFamily(togglePerson(family, person))}
            />
          ))}
        </View>
      ) : (
        <Text className={`py-8 text-center text-ink-soft ${TYPE.body}`}>
          Nobody here yet. Add someone you like to call.
        </Text>
      )}
      {tagging ? (
        <TagSheet
          person={tagging}
          onSave={(tag) => saveTag(tagging.id, tag)}
          onClose={() => setTagging(undefined)}
        />
      ) : null}
      {adding ? <AddContactSheet onClose={() => setAdding(false)} /> : null}
    </Page>
  );
}
