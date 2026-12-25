import { parsePhoneNumberFromString } from "libphonenumber-js";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";

import { ContactList, ContactSearch, togglePerson } from "@/contact-picker";
import { RoundButton, TYPE } from "@/design";
import { MAX_NAME_LENGTH, MAX_TAG_LENGTH, TAG_IDEAS, tagOf } from "@/family";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { Sheet } from "@/sheet";
import { Button, Icon } from "@/ui";
import type { IconName } from "@/ui";

const phoneText = (phone: string) => parsePhoneNumberFromString(phone, "IN")?.formatInternational() ?? phone;

function SwipeAction({
  icon,
  title,
  label,
  look,
  color,
  onPress,
}: {
  icon: IconName;
  title: string;
  label: string;
  look: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`w-[72px] items-center justify-center gap-1 rounded-[20px] active:opacity-70 ${look}`}
    >
      <Icon name={icon} color={color} />
      <Text className={TYPE.label} style={{ color }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** Drag a contact to the left to show Edit and Remove. */
export function SwipeableContact({
  name,
  onEdit,
  onRemove,
  children,
}: {
  name: string;
  onEdit: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <Swipeable
      friction={1.5}
      rightThreshold={40}
      overshootRight={false}
      containerStyle={{ overflow: "visible" }}
      renderRightActions={(_progress, _translation, { close }) => (
        <View className="flex-row gap-2 py-0.5 pl-2 pr-0.5">
          <SwipeAction
            icon="pencil"
            title="Edit"
            label={`Edit ${name}`}
            look="bg-mind-soft"
            color="#2F54EB"
            onPress={() => {
              close();
              onEdit();
            }}
          />
          <SwipeAction
            icon="trash-2"
            title="Remove"
            label={`Remove ${name}`}
            look="bg-bad"
            color="#FFFFFF"
            onPress={onRemove}
          />
        </View>
      )}
    >
      {/* A screen reader cannot swipe, so it gets the same two actions in its menu. */}
      <View
        accessibilityActions={[
          { name: "edit", label: `Edit ${name}` },
          { name: "remove", label: `Remove ${name}` },
        ]}
        onAccessibilityAction={({ nativeEvent }) =>
          nativeEvent.actionName === "edit" ? onEdit() : onRemove()
        }
      >
        {children}
      </View>
    </Swipeable>
  );
}

function Field({
  title,
  value,
  maxLength,
  placeholder,
  onChange,
}: {
  title: string;
  value: string;
  maxLength: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <View className="min-h-[52px] flex-row items-center gap-3 rounded-2xl border-2 border-line bg-canvas px-4">
      <Text className={`w-11 text-ink-soft ${TYPE.label}`}>{title}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor="#5A6070"
        accessibilityLabel={title}
        returnKeyType="done"
        className="min-w-0 flex-1 p-0 font-note text-[15px] text-ink"
      />
      <Text className="font-code-soft text-[12px] leading-4 text-ink-soft">
        {value.length}/{maxLength}
      </Text>
    </View>
  );
}

function EditContactSheet({
  person,
  onSave,
  onClose,
}: {
  person: FamilyMember;
  onSave: (person: FamilyMember) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(person.name);
  const [tag, setTag] = useState(tagOf(person));
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
            Edit contact
          </Text>
          <Text numberOfLines={1} className={`text-ink-soft ${TYPE.note}`}>
            {phoneText(person.phone)}
          </Text>
        </View>
        <RoundButton icon="x" label="Close" size={40} onPress={onClose} />
      </View>
      <View className="gap-2">
        <Field
          title="Name"
          value={name}
          maxLength={Math.max(MAX_NAME_LENGTH, person.name.length)}
          placeholder="Their name"
          onChange={setName}
        />
        <Field
          title="Tag"
          value={tag}
          maxLength={MAX_TAG_LENGTH}
          placeholder="Nani, Best friend"
          onChange={setTag}
        />
      </View>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        className="-mx-5"
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
      >
        {TAG_IDEAS.map((idea) => {
          const selected = idea === tag.trim();
          return (
            <Pressable
              key={idea}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => setTag(selected ? "" : idea)}
              className={`h-9 justify-center rounded-full border px-3.5 active:opacity-70 ${selected ? "border-charisma bg-charisma-soft" : "border-line bg-card"}`}
            >
              <Text className={`${selected ? "text-charisma" : "text-ink"} ${TYPE.label}`}>{idea}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Button
        title="Save"
        disabled={name.trim() === ""}
        onPress={() => onSave({ ...person, name: name.trim(), tag: tag.trim() })}
      />
    </Sheet>
  );
}

function AddContactSheet({ onClose }: { onClose: () => void }) {
  const { family, saveFamily } = useSettings();
  const [search, setSearch] = useState("");
  const { height } = useWindowDimensions();
  return (
    <Sheet scrim="bg-ink/45" onClose={onClose}>
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
        Add Contact
      </Text>
      <ContactSearch value={search} onChange={setSearch} />
      <View style={{ height: height * 0.38, minHeight: 120, flexShrink: 1 }}>
        <ContactList
          search={search}
          picked={family}
          onToggle={(person) => saveFamily(togglePerson(family, person))}
        />
      </View>
      <Button title="Done" onPress={onClose} />
    </Sheet>
  );
}

/** What a list of contacts needs to change them. Only the copy in this app changes, never the phone's contacts. */
export const useContactEditor = () => {
  const { family, saveFamily } = useSettings();
  const [editing, setEditing] = useState<FamilyMember>();
  const [adding, setAdding] = useState(false);
  const close = () => setEditing(undefined);
  const remove = ({ id }: FamilyMember) => {
    saveFamily(family.filter((person) => person.id !== id));
  };
  const save = (changed: FamilyMember) => {
    saveFamily(family.map((person) => (person.id === changed.id ? changed : person)));
    close();
  };
  return {
    add: () => setAdding(true),
    edit: setEditing,
    remove,
    // The key keeps the sheet open while the first person is added and the page around it changes.
    sheet: editing ? (
      <EditContactSheet key="sheet" person={editing} onSave={save} onClose={close} />
    ) : adding ? (
      <AddContactSheet key="sheet" onClose={() => setAdding(false)} />
    ) : null,
  };
};

export function SwipeHint() {
  return (
    <Text className={`text-center text-ink-soft ${TYPE.note}`}>Swipe a contact left to edit or remove</Text>
  );
}
