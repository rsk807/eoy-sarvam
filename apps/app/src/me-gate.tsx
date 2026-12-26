import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";

import { messageOf, useMe } from "@/me";
import type { Me } from "@/me";
import { Button, ErrorText } from "@/ui";

/** Shows its content once the query has loaded. Old data stays on screen while offline. */
export function QueryGate<Data>({
  query: { data, isError, error, refetch, isFetching },
  children,
}: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  const { t } = useTranslation();
  if (data !== undefined) {
    return children(data);
  }
  return (
    <View className="flex-1 justify-center gap-4 p-8">
      {isError ? (
        <>
          <ErrorText>{messageOf(error, t)}</ErrorText>
          <Button
            title={t("common.tryAgain")}
            kind="secondary"
            busy={isFetching}
            onPress={() => void refetch()}
          />
        </>
      ) : (
        <ActivityIndicator colorClassName="accent-ink" size="large" />
      )}
    </View>
  );
}

/** Shows its content once the account has loaded. */
export function MeGate({ children }: { children: (me: Me) => ReactNode }) {
  return <QueryGate query={useMe()}>{children}</QueryGate>;
}
