import { useQuery } from "@tanstack/react-query";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-contacts";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Linking, Pressable, Text, View } from "react-native";

import { CARD, TYPE } from "@/design";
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
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={person.name}
      accessibilityState={{ checked: added }}
      onPress={onToggle}
      className="min-h-[64px] flex-row items-center gap-3 border-t border-line active:opacity-70"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-charisma-soft">
        <Text className={`text-charisma ${TYPE.title}`}>{initialOf(person.name)}</Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className={`text-ink ${TYPE.title}`}>
          {person.name}
        </Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{maskPhone(person.phone)}</Text>
      </View>
      <View
        className={`h-8 w-8 items-center justify-center rounded-full border ${added ? "border-charisma bg-charisma" : "border-line-deep"}`}
      >
        <Icon name={added ? "check" : "plus"} size={16} color={added ? "card" : "ink"} />
      </View>
    </Pressable>
  );
}

/** What the list shows while it has nobody in it. */
function EmptyList({ search, onAllowed }: { search: string; onAllowed: () => void }) {
  const { t } = useTranslation();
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
    return <ActivityIndicator colorClassName="accent-ink" className="py-8" />;
  }
  if (permission.data?.granted === false) {
    return (
      <View className={`gap-3 p-4 ${CARD}`}>
        <Text className={`text-ink ${TYPE.title}`}>{t("setup.showContacts")}</Text>
        <Text className={`text-ink-soft ${TYPE.note}`}>{t("setup.contactsPrivate")}</Text>
        <Button
          title={t(permission.data.canAskAgain ? "setup.allowContacts" : "common.openSettings")}
          kind="secondary"
          onPress={() => void allow()}
        />
      </View>
    );
  }
  if (permission.isError || contacts.isError) {
    return (
      <View className="gap-3 py-4">
        <ErrorText>{t("setup.contactsFailed")}</ErrorText>
        <Button
          title={t("common.tryAgain")}
          kind="secondary"
          onPress={() => void Promise.all([permission.refetch(), contacts.refetch()])}
        />
      </View>
    );
  }
  return (
    <Text className={`py-8 text-center text-ink-soft ${TYPE.body}`}>
      {search ? t("setup.nobodyCalled", { search }) : t("setup.noContacts")}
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
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      className="flex-1"
    />
  );
}
