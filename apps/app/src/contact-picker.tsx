import { useQuery } from "@tanstack/react-query";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-contacts";
import { ActivityIndicator, FlatList, Linking, Pressable, Text, TextInput, View } from "react-native";

import { RAISED, TYPE } from "@/design";
import { maskPhone, readContacts } from "@/family";
import type { FamilyMember } from "@/settings";
import { Button, ErrorText, Icon } from "@/ui";

export const initialOf = (name: string) => (Array.from(name.trim())[0] ?? "?").toUpperCase();

export const togglePerson = (people: Array<FamilyMember>, person: FamilyMember) =>
  people.some(({ id }) => id === person.id)
    ? people.filter(({ id }) => id !== person.id)
    : [...people, person];

const useContacts = () => {
  const { data: permission } = useQuery({ queryKey: ["contacts-permission"], queryFn: getPermissionsAsync });
  return useQuery({ queryKey: ["contacts"], queryFn: readContacts, enabled: permission?.granted === true });
};

export function ContactSearch({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <View className="min-h-[48px] flex-row items-center gap-2 rounded-full border-2 border-line bg-card px-4">
      <Icon name="search" color="#5A6070" />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Search contacts..."
        placeholderTextColor="#5A6070"
        autoCorrect={false}
        accessibilityLabel="Search contacts"
        className="flex-1 p-0 font-body text-[15px] text-ink"
      />
    </View>
  );
}

function ContactRow({
  person,
  added,
  onToggle,
}: {
  person: FamilyMember;
  added: boolean;
  onToggle: () => void;
}) {
  return (
    <View className={`flex-row items-center justify-between gap-3 px-4 py-3 ${RAISED}`}>
      <View className="flex-1 flex-row items-center gap-3">
        <View
          className={`h-10 w-10 items-center justify-center rounded-full ${added ? "bg-charisma-soft" : "bg-sand"}`}
        >
          <Text className={`${added ? "text-charisma" : "text-ink"} ${TYPE.title}`}>
            {initialOf(person.name)}
          </Text>
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
            {person.name}
          </Text>
          <Text className={`text-ink-soft ${TYPE.note}`}>{maskPhone(person.phone)}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${added ? "Remove" : "Add"} ${person.name}`}
        accessibilityState={{ selected: added }}
        hitSlop={8}
        onPress={onToggle}
        className={`min-h-[36px] flex-row items-center gap-1 rounded-full border px-3 py-1 active:opacity-70 ${added ? "border-health bg-health-soft" : "border-line bg-sand"}`}
      >
        <Icon name={added ? "circle-check" : "plus"} size={15} color={added ? "#0D9488" : "#111318"} />
        <Text className={`text-ink ${TYPE.label}`}>{added ? "Added" : "Add"}</Text>
      </Pressable>
    </View>
  );
}

/** What the list shows while it has nobody in it. */
function EmptyList({ search, onAllowed }: { search: string; onAllowed: () => void }) {
  const permission = useQuery({ queryKey: ["contacts-permission"], queryFn: getPermissionsAsync });
  const contacts = useContacts();

  const allow = async () => {
    if (permission.data?.canAskAgain === false) {
      await Linking.openSettings();
      return;
    }
    await requestPermissionsAsync();
    await permission.refetch();
    onAllowed();
  };

  if (permission.isPending || contacts.isLoading) {
    return <ActivityIndicator color="#111318" className="py-8" />;
  }
  if (permission.data?.granted === false) {
    return (
      <View className={`gap-3 p-4 ${RAISED}`}>
        <Text className={`text-ink ${TYPE.title}`}>Show your contacts</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>
          Names and numbers stay on this phone. They are never uploaded.
        </Text>
        <Button
          title={permission.data.canAskAgain ? "Allow contacts" : "Open settings"}
          kind="secondary"
          onPress={() => void allow()}
        />
      </View>
    );
  }
  if (permission.isError || contacts.isError) {
    return (
      <View className="gap-3 py-4">
        <ErrorText>{"Couldn't read your contacts."}</ErrorText>
        <Button
          title="Try again"
          kind="secondary"
          onPress={() => void Promise.all([permission.refetch(), contacts.refetch()])}
        />
      </View>
    );
  }
  return (
    <Text className={`py-8 text-center text-ink-soft ${TYPE.body}`}>
      {search ? `Nobody called “${search}”` : "No contacts with a phone number"}
    </Text>
  );
}

/** The contacts on this phone, each with a button that adds or removes the person. */
export function ContactList({
  search,
  picked,
  onToggle,
}: {
  search: string;
  picked: Array<FamilyMember>;
  onToggle: (person: FamilyMember) => void;
}) {
  const contacts = useContacts();
  const query = search.trim().toLowerCase();
  const shown = (contacts.data ?? []).filter(({ name }) => name.toLowerCase().includes(query));
  return (
    <FlatList
      data={shown}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => (
        <ContactRow
          person={item}
          added={picked.some(({ id }) => id === item.id)}
          onToggle={() => onToggle(item)}
        />
      )}
      ListEmptyComponent={<EmptyList search={search.trim()} onAllowed={() => void contacts.refetch()} />}
      contentContainerStyle={{ gap: 8 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      className="flex-1"
    />
  );
}
