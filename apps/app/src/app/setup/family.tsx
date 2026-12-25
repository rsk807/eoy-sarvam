import { useQuery } from "@tanstack/react-query";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-contacts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, Text, TextInput, View } from "react-native";

import { RAISED, TYPE } from "@/design";
import { maskPhone, readContacts, relationOf } from "@/family";
import { CALL_MINUTES, CALL_REWARD } from "@/rewards";
import { useSettings } from "@/settings";
import type { FamilyMember } from "@/settings";
import { SetupTitle, StepHeader } from "@/setup";
import { Button, ErrorText, Icon, SafeArea } from "@/ui";

const initialOf = (name: string) => (Array.from(name.trim())[0] ?? "?").toUpperCase();

function Chip({ name }: { name: string }) {
  const relation = relationOf(name);
  return (
    <View className="flex-row items-center gap-2 rounded-full border-2 border-line bg-card py-1 pl-1 pr-3">
      <View className="h-7 w-7 items-center justify-center rounded-full bg-charisma-soft">
        <Text className={`text-charisma ${TYPE.label}`}>{initialOf(name)}</Text>
      </View>
      <Text className={`text-ink ${TYPE.label}`}>{name.trim().split(/\s+/)[0]}</Text>
      {relation === undefined ? null : (
        <View className="rounded-full bg-charisma-soft px-2 py-1">
          <Text className={`text-ink ${TYPE.label}`}>{relation}</Text>
        </View>
      )}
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

const useContacts = () => {
  const { data: permission } = useQuery({ queryKey: ["contacts-permission"], queryFn: getPermissionsAsync });
  return useQuery({ queryKey: ["contacts"], queryFn: readContacts, enabled: permission?.granted === true });
};

export default function FamilyScreen() {
  const router = useRouter();
  const { family, saveFamily } = useSettings();
  const [picked, setPicked] = useState(family);
  const [search, setSearch] = useState("");
  const contacts = useContacts();
  const query = search.trim().toLowerCase();
  const shown = (contacts.data ?? []).filter(({ name }) => name.toLowerCase().includes(query));
  const next = () => router.push("/setup/ready");

  const toggle = (person: FamilyMember) =>
    setPicked(
      picked.some(({ id }) => id === person.id)
        ? picked.filter(({ id }) => id !== person.id)
        : [...picked, person],
    );

  return (
    <SafeArea className="flex-1 bg-canvas">
      <View className="flex-1 px-5 py-6">
        <View className="gap-4 pb-4">
          <StepHeader step={4} onBack={() => router.back()} onSkip={next} />
          <View className="gap-3 pt-4">
            <SetupTitle
              title="Who keeps you grounded?"
              text="Pick close family members you can call during breaks to earn Charisma."
            />
            <View className="min-h-[48px] flex-row items-center gap-2 rounded-full border-2 border-line bg-card px-4">
              <Icon name="search" color="#5A6070" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search contacts..."
                placeholderTextColor="#5A6070"
                autoCorrect={false}
                accessibilityLabel="Search contacts"
                className="flex-1 p-0 font-body text-[15px] text-ink"
              />
            </View>
            {picked.length > 0 ? (
              <View className="flex-row flex-wrap gap-2">
                {picked.map(({ id, name }) => (
                  <Chip key={id} name={name} />
                ))}
              </View>
            ) : null}
          </View>
        </View>

        <FlatList
          data={shown}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <ContactRow
              person={item}
              added={picked.some(({ id }) => id === item.id)}
              onToggle={() => toggle(item)}
            />
          )}
          ListEmptyComponent={<EmptyList search={search.trim()} onAllowed={() => void contacts.refetch()} />}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          className="flex-1"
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
