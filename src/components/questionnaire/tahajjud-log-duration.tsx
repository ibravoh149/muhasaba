import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { InfoCard } from "@/components/info-card";
import {
  ReflectionConfirmation,
  SuccessConfirmation,
} from "@/components/questionnaire/confirmation-screens";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { TimePickerSheet } from "@/components/questionnaire/time-picker-sheet";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useTahajjudTimer } from "@/context/tahajjud-timer-context";
import { useLogActivity } from "@/hooks/use-activity-log";
import { useCalculationMethod } from "@/hooks/use-calculation-method";
import { useLoggedEntry } from "@/hooks/use-logged-entry";
import { usePrayerTimes } from "@/hooks/use-prayer-times";
import { formatMinutes } from "@/lib/format-duration";
import { alertLogNotSaved } from "@/lib/log-error";
import { flipInRtl } from "@/lib/rtl";
import type { UserDeedConfig } from "@/types/deed";

function formatTime(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

const DAY_MINUTES = 24 * 60;
// Longer than any night: a "duration" above this means the times were entered the wrong way round.
const MAX_NIGHT_MINUTES = 12 * 60;

const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

// Only the clock times matter. An end at or before the start is after midnight: 11 pm to 1 am is 2 hours.
function calcDuration(start: Date, end: Date): number {
  return (minutesOfDay(end) - minutesOfDay(start) + DAY_MINUTES) % DAY_MINUTES;
}

type Phase = "form" | "success" | "reflection";

export function TahajjudLogDuration({
  configId,
  config,
  initialDate,
}: Readonly<{
  configId: string;
  config: UserDeedConfig | undefined;
  initialDate: Date;
}>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const { timerStatus } = useTahajjudTimer();
  const { methodKey } = useCalculationMethod();
  const { prayers } = usePrayerTimes(methodKey);

  const fajrDate = (() => {
    const entry = prayers.find((p) => p.key === "fajr");
    return entry?.timeMs ? new Date(entry.timeMs) : null;
  })();

  const [phase, setPhase] = useState<Phase>("form");
  const [selectedDate, setSelectedDate] = useState(initialDate);

  const [startTime, setStartTime] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [endTime, setEndTime] = useState(() => {
    const d = new Date();
    d.setHours(1, 0, 0, 0);
    return d;
  });

  // Tahajjud ends at Fajr: a morning time past Fajr is pulled back to it. Evening times are before midnight.
  function capAtFajr(time: Date): Date {
    if (!fajrDate) return time;
    const isMorning = time.getHours() < 12;
    if (!isMorning || minutesOfDay(time) <= minutesOfDay(fajrDate)) return time;
    const capped = new Date(time);
    capped.setHours(fajrDate.getHours(), fajrDate.getMinutes(), 0, 0);
    return capped;
  }

  function handleStartChange(newStart: Date) {
    setStartTime(capAtFajr(newStart));
  }

  function handleEndChange(newEnd: Date) {
    setEndTime(capAtFajr(newEnd));
  }

  const [startPickerVisible, setStartPickerVisible] = useState(false);
  const [endPickerVisible, setEndPickerVisible] = useState(false);

  const durationMinutes = calcDuration(startTime, endTime);

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, "0"),
    String(selectedDate.getDate()).padStart(2, "0"),
  ].join("-");

  // Block manual log when a timer is actively running for the same date
  const isTimerActiveForDate =
    timerStatus.status === "running" && timerStatus.dateKey === dateKey;
  const canSubmit =
    durationMinutes > 0 && durationMinutes <= MAX_NIGHT_MINUTES && !isTimerActiveForDate;

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const saved = Number((entry?.value as { duration?: unknown } | null | undefined)?.duration);
    if (!Number.isFinite(saved) || saved <= 0 || saved > MAX_NIGHT_MINUTES) return;
    const end = new Date(startTime);
    end.setMinutes(end.getMinutes() + saved);
    setEndTime(end);
  });

  function reloadAuthSession() {
    if (user?.has_activity) return;
    retryRestore();
  }

  function handleSubmit() {
    const targetMinutes = (config?.config as { target?: number } | undefined)?.target ?? 0;
    logActivity(
      {
        category_id: config?.category_id.id ?? "",
        user_deed_config_id: configId,
        date: dateKey,
        value: { duration: durationMinutes },
      },
      {
        onSuccess: () => {
          reloadAuthSession();
          setPhase(durationMinutes >= targetMinutes ? "success" : "reflection");
        },
        onError: alertLogNotSaved,
      },
    );
  }

  if (phase === "success") {
    return (
      <SuccessConfirmation
        onUpdateAnother={() => router.replace("/(tabs)/goals")}
        onGoHome={() => router.replace("/(tabs)/")}
      />
    );
  }
  if (phase === "reflection") {
    return (
      <ReflectionConfirmation
        onUpdateAnother={() => router.replace("/(tabs)/goals")}
        onGoHome={() => router.replace("/(tabs)/")}
      />
    );
  }

  const goalName = config ? t(`goals.${config.category_id.key}`) : "";

  return (
    <>
      <QuestionnaireShell
        goalName={goalName}
        goalSubtitle={t("questionnaire.goalSubtitles.tahajjud")}
        onSubmit={handleSubmit}
        isPending={isPending}
        canSubmit={canSubmit}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
      >
        {isTimerActiveForDate && (
          <InfoCard
            type="warning"
            icon="timer-outline"
            title={t("questionnaire.tahajjud.activeTimerTitle")}
            description={t("questionnaire.tahajjud.activeTimer")}
          />
        )}

        <ThemedText style={styles.sectionTitle}>
          {t("questionnaire.tahajjud.whenDidYouObserve")}
        </ThemedText>

        <View style={styles.card}>
          <Pressable style={styles.timeRow} onPress={() => setStartPickerVisible(true)}>
            <ThemedText style={styles.timeLabel}>
              {t("questionnaire.tahajjud.startTime")}
            </ThemedText>
            <View style={styles.timeRight}>
              <ThemedText style={styles.timeValue}>{formatTime(startTime)}</ThemedText>
              <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.timeRow} onPress={() => setEndPickerVisible(true)}>
            <ThemedText style={styles.timeLabel}>
              {t("questionnaire.tahajjud.endTime")}
            </ThemedText>
            <View style={styles.timeRight}>
              <ThemedText style={styles.timeValue}>{formatTime(endTime)}</ThemedText>
              <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.durationRow}>
            <ThemedText style={styles.durationLabel}>
              {t("questionnaire.tahajjud.duration")}
            </ThemedText>
            <ThemedText style={styles.durationValue}>
              {formatMinutes(t, durationMinutes)}
            </ThemedText>
          </View>

          <ThemedText style={styles.quietMoment}>
            {t("questionnaire.tahajjud.quietMoment")}
          </ThemedText>
        </View>
      </QuestionnaireShell>

      <TimePickerSheet
        visible={startPickerVisible}
        onClose={() => setStartPickerVisible(false)}
        value={startTime}
        onChange={handleStartChange}
      />
      <TimePickerSheet
        visible={endPickerVisible}
        onClose={() => setEndPickerVisible(false)}
        value={endTime}
        onChange={handleEndChange}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
    overflow: "hidden",
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  timeLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  timeRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  timeValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.base700,
    marginHorizontal: Spacing.md,
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  durationLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  durationValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  quietMoment: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: "center",
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});
