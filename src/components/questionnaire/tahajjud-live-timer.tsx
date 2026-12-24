import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { InfoCard } from "@/components/info-card";
import {
  ReflectionConfirmation,
  SuccessConfirmation,
} from "@/components/questionnaire/confirmation-screens";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { ThemedButton } from "@/components/themed-button";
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
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { useIsPastMs } from "@/hooks/use-is-past-ms";
import { usePrayerTimes } from "@/hooks/use-prayer-times";
import { useToday } from "@/hooks/use-today";
import { alertLogNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${String(h).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}

function nextDayKey(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const d = new Date(year, month - 1, date + 1);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

type Phase = "timer" | "success" | "reflection";

export function TahajjudLiveTimer({
  configId,
  config,
}: Readonly<{
  configId: string;
  config: UserDeedConfig | undefined;
}>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { timerStatus, startTimer, stopTimer, cancelTimer, clearStopped } =
    useTahajjudTimer();
  const { methodKey } = useCalculationMethod();
  const { prayers, next, hasLocation } = usePrayerTimes(methodKey);
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const today = useToday();
  const { i18n } = useTranslation();

  const [phase, setPhase] = useState<Phase>("timer");

  const startedAt =
    timerStatus.status === "running" ? timerStatus.startedAt : null;
  const elapsedSeconds = useElapsedSeconds(startedAt);

  // When timer transitions to stopped, seed editable duration from durationSeconds
  const stoppedDurationSeconds =
    timerStatus.status === "stopped" ? timerStatus.durationSeconds : 0;

  const [prevTimerStatus, setPrevTimerStatus] = useState(timerStatus.status);
  const [editedMinutes, setEditedMinutes] = useState(() =>
    timerStatus.status === "stopped"
      ? String(Math.max(1, Math.round(timerStatus.durationSeconds / 60)))
      : "",
  );

  if (timerStatus.status !== prevTimerStatus) {
    setPrevTimerStatus(timerStatus.status);
    if (timerStatus.status === "stopped") {
      setEditedMinutes(
        String(Math.max(1, Math.round(timerStatus.durationSeconds / 60))),
      );
    }
    if (timerStatus.status === "idle") {
      setEditedMinutes("");
    }
  }

  // The night runs from Isha to the next Fajr: before today's Fajr it ends at that Fajr,
  // after Isha it ends at tomorrow's. Between Fajr and Isha there is no night to time.
  const todayFajrMs = prayers.find((p) => p.key === "fajr")?.timeMs ?? 0;
  const ishaMs = prayers.find((p) => p.key === "isha")?.timeMs ?? 0;
  const isPastFajr = useIsPastMs(todayFajrMs);
  const isPastIsha = useIsPastMs(ishaMs);
  const isDaytime = isPastFajr && !isPastIsha;
  const fajrMs = isPastIsha && next?.key === "fajr" ? next.timeMs : todayFajrMs;
  // The Islamic day begins at Maghrib, so a night that starts after Isha is the next day's.
  const nightKey = isPastIsha ? nextDayKey(today) : today;

  const isRunning = timerStatus.status === "running";
  const isStopped = timerStatus.status === "stopped";
  const isIdle = timerStatus.status === "idle";

  function reloadAuthSession() {
    if (user?.has_activity) return;
    retryRestore();
  }

  async function handleStart() {
    if (!hasLocation || isDaytime) return;
    await startTimer({
      configId,
      categoryId: config?.category_id.id ?? "",
      dateKey: nightKey,
      fajrMs,
    });
  }

  function handleStop() {
    stopTimer();
  }

  function handleLog() {
    const durationMinutes = Number.parseInt(editedMinutes, 10);
    if (!durationMinutes || durationMinutes <= 0) return;

    const timerDateKey =
      timerStatus.status === "stopped" ? timerStatus.dateKey : nightKey;
    const targetMinutes =
      (config?.config as { target?: number } | undefined)?.target ?? 0;

    logActivity(
      {
        category_id: config?.category_id.id ?? "",
        user_deed_config_id: configId,
        date: timerDateKey,
        value: { duration: durationMinutes },
      },
      {
        onSuccess: () => {
          reloadAuthSession();
          clearStopped();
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

  const loggedFor = isIdle ? nightKey : timerStatus.dateKey;
  const [loggedYear, loggedMonth, loggedDate] = loggedFor.split("-").map(Number);
  const loggedForText = new Date(loggedYear, loggedMonth - 1, loggedDate).toLocaleDateString(
    i18n.language,
    { weekday: "short", day: "numeric", month: "short" },
  );

  const canLog = isStopped && Number.parseInt(editedMinutes, 10) > 0;
  const clockSeconds = isRunning ? elapsedSeconds : stoppedDurationSeconds;

  const timerFooter = (
    <View style={styles.buttonStack}>
      {isStopped && (
        <>
          <ThemedButton
            label={t("questionnaire.tahajjud.logTime")}
            onPress={handleLog}
            disabled={isPending || !canLog}
            loading={isPending}
            fullWidth
          />
          <Pressable style={styles.cancelBtn} onPress={cancelTimer}>
            <ThemedText style={styles.cancelLabel}>
              {t("questionnaire.tahajjud.cancelTimer")}
            </ThemedText>
          </Pressable>
        </>
      )}
      {isRunning && (
        <ThemedButton
          label={t("questionnaire.tahajjud.stopTimer")}
          onPress={handleStop}
          fullWidth
        />
      )}
      {isIdle && (
        <ThemedButton
          label={t("questionnaire.tahajjud.startTimer")}
          onPress={handleStart}
          disabled={!hasLocation || isDaytime}
          fullWidth
        />
      )}
    </View>
  );

  return (
    <QuestionnaireShell
      showDateChip={false}
      footer={timerFooter}
    >
      {/* Clock display */}
      <View style={styles.clockContainer}>
        <View style={styles.clockFace}>
          <ThemedText
            style={[styles.clockText, isRunning && styles.clockTextRunning]}
          >
            {formatElapsed(clockSeconds)}
          </ThemedText>
        </View>
      </View>

      {/* Stopped state: review & edit duration */}
      {isStopped && (
        <View style={styles.reviewCard}>
          <ThemedText style={styles.reviewTitle}>
            {timerStatus.stoppedByFajr
              ? t("questionnaire.tahajjud.timerEndedAtFajr")
              : t("questionnaire.tahajjud.reviewDuration")}
          </ThemedText>
          <View style={styles.minutesRow}>
            <TextInput
              style={styles.minutesInput}
              keyboardType="number-pad"
              value={editedMinutes}
              onChangeText={setEditedMinutes}
              placeholderTextColor={Palette.base500}
            />
            <ThemedText style={styles.minutesUnit}>
              {t("questionnaire.tahajjud.editDuration")}
            </ThemedText>
          </View>
        </View>
      )}

      {/* Warning: no location or past Fajr */}
      {isIdle && !hasLocation && (
        <InfoCard
          type="warning"
          icon="location-outline"
          title={t("questionnaire.tahajjud.noLocationTitle")}
          description={t("questionnaire.tahajjud.noLocation")}
        />
      )}
      {hasLocation && !isDaytime && loggedFor > today && (
        <InfoCard
          type="info"
          icon="moon-outline"
          title={t("questionnaire.tahajjud.nextDayTitle", { date: loggedForText })}
          description={t("questionnaire.tahajjud.nextDay")}
        />
      )}
      {isIdle && hasLocation && isDaytime && (
        <InfoCard
          type="warning"
          icon="time-outline"
          title={t("questionnaire.tahajjud.timerClosedTitle")}
          description={t("questionnaire.tahajjud.timerClosed")}
        />
      )}
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  clockContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.xl,
  },
  clockFace: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Palette.base700,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "90%",
  },
  clockText: {
    fontFamily: Fonts.digital,
    fontSize: 48,
    lineHeight: 64,
    color: Palette.base300,
    letterSpacing: 2,
    fontVariant: ["tabular-nums"],
  },
  clockTextRunning: {
    color: Palette.white,
  },
  reviewCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  reviewTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  minutesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  minutesInput: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.accent,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    minWidth: 70,
    textAlign: "center",
  },
  minutesUnit: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    flex: 1,
  },
  buttonStack: {
    gap: Spacing.sm,
  },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: Spacing.sm,
  },
  cancelLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
});
