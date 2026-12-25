import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useMutation } from "@tanstack/react-query";
import {
  addDays,
  addHours,
  addMinutes,
  differenceInCalendarDays,
  format,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfHour,
  startOfWeek,
  subMinutes,
} from "date-fns";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { AppTile } from "@/app-logos";
import { ChoicePill } from "@/choice-pill";
import { CARD, Page, RoundButton, TYPE, Toggle, useGoBack } from "@/design";
import { messageOf } from "@/me";
import { APPS } from "@/settings";
import { useNow } from "@/time";
import { DEFAULT_ALERT, LEAD_MINUTES, REPEATS, useTodoDraft, useTodos } from "@/todos";
import type { Alert } from "@/todos";
import { Button, ErrorText, Icon } from "@/ui";
import type { IconName } from "@/ui";

const LEADS = { 0: "At time", 10: "10m early", 30: "30m early", 60: "1h early" };
const REPEAT_LABELS = { once: "Once", daily: "Daily", weekdays: "Weekdays", weekly: "Weekly" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = [
  { label: "12:30 PM", hour: 12, minute: 30 },
  { label: "6:00 PM", hour: 18, minute: 0 },
  { label: "9:00 PM", hour: 21, minute: 0 },
];
const DAYS_SHOWN = 14;

const nextHour = () => startOfHour(addHours(new Date(), 1));

/** The same time on another day. */
const onDay = (day: Date, time: Date) => {
  const date = new Date(day);
  date.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return date;
};
const atTime = (day: Date, hour: number, minute: number) => {
  const date = new Date(day);
  date.setHours(hour, minute, 0, 0);
  return date;
};

function DatePicker({ date, now, onChange }: { date: Date; now: Date; onChange: (day: Date) => void }) {
  const thisWeek = startOfWeek(now, { weekStartsOn: 1 });
  const ahead = differenceInCalendarDays(date, thisWeek);
  const first = ahead >= 0 && ahead < DAYS_SHOWN ? thisWeek : startOfWeek(date, { weekStartsOn: 1 });
  const today = startOfDay(now);
  const quick = [
    { name: "Today", day: today },
    { name: "Tomorrow", day: addDays(today, 1) },
    { name: format(addDays(today, 2), "EEE"), day: addDays(today, 2) },
  ];
  const openCalendar = () =>
    DateTimePickerAndroid.open({
      mode: "date",
      value: date,
      minimumDate: today,
      firstDayOfWeek: 1,
      onValueChange: (_event, day) => onChange(day),
    });

  return (
    <View className={`gap-2 p-3 ${CARD}`}>
      <View className="flex-row items-center justify-between">
        <Text className={`text-ink-soft ${TYPE.label}`}>Date</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${format(date, "MMMM yyyy")}. Open the full calendar`}
          hitSlop={16}
          onPress={openCalendar}
          className="flex-row items-center gap-1 active:opacity-70"
        >
          <Text className="font-code text-[12px] leading-4 tracking-[0.2px] text-mind">
            {format(date, "MMMM yyyy")}
          </Text>
          <Icon name="chevron-right" size={14} color="#2F54EB" />
        </Pressable>
      </View>
      <View className="flex-row gap-1" accessibilityRole="radiogroup">
        {quick.map(({ name, day }) => (
          <ChoicePill
            key={name}
            label={`${name} · ${format(day, "d MMM")}`}
            font="date"
            selected={isSameDay(day, date)}
            onPress={() => onChange(day)}
          />
        ))}
      </View>
      <View className="border-t border-line pt-1">
        <View className="flex-row">
          {WEEKDAYS.map((name) => (
            <Text
              key={name}
              accessible={false}
              className="flex-1 py-0.5 text-center font-body text-[11px] leading-4 text-ink-soft"
            >
              {name.slice(0, 1)}
            </Text>
          ))}
        </View>
        {[0, 7].map((week) => (
          <View key={week} className="flex-row gap-1 pt-1">
            {WEEKDAYS.map((name, index) => {
              const day = addDays(first, week + index);
              const past = day < today;
              const selected = isSameDay(day, date);
              const muted = past || !isSameMonth(day, date);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={format(day, "EEEE d MMMM")}
                  accessibilityState={{ selected, disabled: past }}
                  disabled={past}
                  hitSlop={{ top: week === 0 ? 10 : 2, bottom: week === 0 ? 2 : 10 }}
                  onPress={() => onChange(day)}
                  className={`h-[26px] flex-1 items-center justify-center rounded-full active:opacity-70 ${selected ? "bg-ink" : ""}`}
                >
                  <Text
                    className={`text-[12px] leading-4 ${selected ? "font-code text-white" : muted ? "font-code-soft text-ink-soft" : "font-code-soft text-ink"}`}
                  >
                    {day.getDate()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function TimePicker({ date, onChange }: { date: Date; onChange: (date: Date) => void }) {
  const openClock = () =>
    DateTimePickerAndroid.open({
      mode: "time",
      value: date,
      onValueChange: (_event, time) => onChange(onDay(date, time)),
    });
  return (
    <View className={`gap-2 p-3 ${CARD}`}>
      <Text className={`text-ink-soft ${TYPE.label}`}>Time</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${format(date, "h:mm a")}. Change the time`}
        onPress={openClock}
        className="items-center rounded-2xl border border-line bg-canvas py-2 active:opacity-70"
      >
        <Text className="font-code text-[28px] leading-[34px] tracking-[-0.5px] text-ink">
          {format(date, "hh : mm a")}
        </Text>
      </Pressable>
      <View className="flex-row gap-1">
        <ChoicePill
          label="In 30m"
          font="smallCode"
          onPress={() => onChange(addMinutes(new Date().setSeconds(0, 0), 30))}
        />
        {TIMES.map(({ label, hour, minute }) => (
          <ChoicePill
            key={label}
            label={label}
            font="smallCode"
            onPress={() => onChange(atTime(date, hour, minute))}
          />
        ))}
      </View>
    </View>
  );
}

function ChipRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <Text className={`text-ink-soft ${TYPE.label}`}>{title}</Text>
      <View className="flex-row gap-1" accessibilityRole="radiogroup" accessibilityLabel={title}>
        {children}
      </View>
    </View>
  );
}

function ModeCard({
  icon,
  title,
  text,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  text: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={`flex-1 gap-1 rounded-[20px] active:opacity-70 ${selected ? "border-2 border-[#D97706] bg-strength-soft p-2" : "border border-line bg-card p-[9px]"}`}
    >
      <View className="h-[22px] flex-row items-center justify-between">
        <Icon name={icon} color={selected ? "#D97706" : "#5A6070"} />
        {selected ? (
          <View className="rounded-full bg-card px-1.5 py-0.5">
            <Text className="font-code text-[10px] leading-[15px] text-strength">Selected</Text>
          </View>
        ) : null}
      </View>
      <Text className="font-title text-[13px] leading-[18px] text-ink">{title}</Text>
      <Text className={`font-body text-[11px] leading-4 ${selected ? "text-strength" : "text-ink-soft"}`}>
        {text}
      </Text>
    </Pressable>
  );
}

export default function ScheduleScreen() {
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const now = new Date(useNow());
  const { todos, update } = useTodos();
  const { draft, set: setDraft } = useTodoDraft();
  const target = id === undefined ? draft : todos.find((todo) => todo.id === id);
  const [start] = useState(() => ({
    date: target?.dueAt ? new Date(target.dueAt) : nextHour(),
    alert: target?.alert ?? DEFAULT_ALERT,
  }));
  const [date, setDate] = useState(start.date);
  const [alert, setAlert] = useState(start.alert);
  const change = (part: Partial<Alert>) => setAlert({ ...alert, ...part });

  const save = useMutation({
    mutationFn: async () => {
      const schedule = { dueAt: date.toISOString(), alert };
      if (id !== undefined) {
        await update(id, schedule);
      } else if (draft) {
        setDraft({ ...draft, ...schedule });
      }
    },
    onSuccess: goBack,
  });

  if (!target && !save.isPending) {
    return (
      <Page footer={<Button title="Go back" onPress={goBack} />}>
        <View className="flex-1 items-center justify-center gap-2">
          <Text accessibilityRole="header" className={`text-center text-ink ${TYPE.headline}`}>
            Nothing to schedule
          </Text>
          <Text className={`text-center text-ink-soft ${TYPE.body}`}>
            This to-do is no longer on your list.
          </Text>
        </View>
      </Page>
    );
  }

  const tooLate = alert.repeat === "once" && subMinutes(date, alert.leadMinutes) <= now;

  return (
    <Page padding={16} gap={12}>
      <View className="flex-row items-center justify-between gap-2">
        <RoundButton icon="arrow-left" label="Back" size={40} onPress={goBack} />
        <Text accessibilityRole="header" className={`text-ink ${TYPE.headline}`}>
          Schedule & Alert
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={11}
          onPress={() => {
            setDate(start.date);
            setAlert(start.alert);
          }}
          className="rounded-full border border-line bg-card px-2 py-1 active:opacity-70"
        >
          <Text className={`text-ink-soft ${TYPE.label}`}>Reset</Text>
        </Pressable>
      </View>

      <DatePicker date={date} now={now} onChange={(day) => setDate(onDay(day, date))} />
      <TimePicker date={date} onChange={setDate} />

      <View className="gap-2 rounded-[20px] border border-line bg-card p-3">
        <ChipRow title="Lead Time">
          {LEAD_MINUTES.map((minutes) => (
            <ChoicePill
              key={minutes}
              label={LEADS[minutes]}
              font="small"
              selected={alert.leadMinutes === minutes}
              onPress={() => change({ leadMinutes: minutes })}
            />
          ))}
        </ChipRow>
        <View className="border-t border-line pt-1">
          <ChipRow title="Repeat">
            {REPEATS.map((repeat) => (
              <ChoicePill
                key={repeat}
                label={REPEAT_LABELS[repeat]}
                font="small"
                selected={alert.repeat === repeat}
                onPress={() => change({ repeat })}
              />
            ))}
          </ChipRow>
        </View>
      </View>

      <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel="Alert type">
        <ModeCard
          icon="bell"
          title="Standard Reminder"
          text="Gentle push"
          selected={alert.mode === "standard"}
          onPress={() => change({ mode: "standard" })}
        />
        <ModeCard
          icon="alarm-clock"
          title="Priority Alarm Alert"
          text="Alarm + Snooze"
          selected={alert.mode === "alarm"}
          onPress={() => change({ mode: "alarm" })}
        />
      </View>

      <View className="flex-row items-center justify-between gap-2 rounded-[20px] border border-line bg-card px-3 py-2">
        <View className="flex-1 flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink font-title text-[13px] leading-5 text-ink">
            Offer Focus Shield in alert
          </Text>
          <View className="flex-row">
            {APPS.map((app, index) => (
              <View key={app.id} style={{ marginLeft: index === 0 ? 0 : -4 }}>
                <AppTile id={app.id} size={20} />
              </View>
            ))}
          </View>
        </View>
        <Toggle
          label="Offer Focus Shield in alert"
          value={alert.shield}
          onChange={(shield) => change({ shield })}
        />
      </View>

      {tooLate ? <ErrorText>That reminder time has passed. Pick a later one.</ErrorText> : null}
      {save.isError ? <ErrorText>{`Your new time is saved. ${messageOf(save.error)}`}</ErrorText> : null}
      <Button
        title={save.isError ? "Try the reminder again" : "Save Alert Schedule"}
        disabled={tooLate}
        busy={save.isPending}
        onPress={() => save.mutate()}
      />
    </Page>
  );
}
