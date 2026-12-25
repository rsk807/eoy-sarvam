import { TextInput, View } from "react-native";

import { Icon } from "@/ui";

export function SearchBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <View className="min-h-[48px] flex-row items-center gap-2 rounded-full border-2 border-line bg-card px-4">
      <Icon name="search" color="#5A6070" />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#5A6070"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={label}
        className="flex-1 p-0 font-body text-[15px] text-ink"
      />
    </View>
  );
}
