import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";

import { timeText } from "@/i18n/format";
import type { Language } from "@/languages";
import { minutesOf } from "@/reminders";

/** A time of day, given as minutes after midnight, as the clock and the picker understand it. */
const timeAt = (minutes: number) => new Date(2026, 0, 1, 0, minutes);

export const minutesText = (minutes: number, language: Language) => timeText(timeAt(minutes), language);

export const pickTime = (minutes: number, onPick: (minutes: number) => void) =>
  DateTimePickerAndroid.open({
    mode: "time",
    value: timeAt(minutes),
    onValueChange: (_event, picked) => onPick(minutesOf(picked)),
  });
