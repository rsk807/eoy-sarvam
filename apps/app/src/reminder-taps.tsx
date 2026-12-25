import { setNotificationHandler, useLastNotificationResponse } from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { z } from "zod";

const dataSchema = z.object({ todoId: z.string() });

// Without this, Android stays silent when a reminder is due while the app is open.
setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

// Lasts until the app is closed, because the last tap is reported again after every sign-in.
let handled: string | null | undefined;

/** Opens the to-do when its reminder is tapped. */
export function ReminderTaps() {
  const router = useRouter();
  const response = useLastNotificationResponse();

  useEffect(() => {
    // A repeating reminder keeps its identifier, so the date tells two taps apart.
    const tap = response && `${response.notification.request.identifier} ${response.notification.date}`;
    if (!response || handled === tap) {
      return;
    }
    const data = dataSchema.safeParse(response.notification.request.content.data);
    if (data.success) {
      handled = tap;
      router.navigate({ pathname: "/todos/[id]/ring", params: { id: data.data.todoId } });
    }
  }, [response, router]);

  return null;
}
