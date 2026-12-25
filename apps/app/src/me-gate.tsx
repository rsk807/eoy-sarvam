import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { messageOf, useMe } from "@/me";
import type { Me } from "@/me";
import { Button, ErrorText } from "@/ui";

/** Shows its content once the account has loaded. Old data stays on screen while offline. */
export function MeGate({ children }: { children: (me: Me) => ReactNode }) {
  const { data, isError, error, refetch, isFetching } = useMe();
  if (data) {
    return children(data);
  }
  return (
    <View className="flex-1 justify-center gap-4 p-8">
      {isError ? (
        <>
          <ErrorText>{messageOf(error)}</ErrorText>
          <Button title="Try again" kind="secondary" busy={isFetching} onPress={() => void refetch()} />
        </>
      ) : (
        <ActivityIndicator color="#111318" size="large" />
      )}
    </View>
  );
}
