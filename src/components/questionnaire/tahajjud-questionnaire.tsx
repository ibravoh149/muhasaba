import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { ExemptConfirmation } from "@/components/questionnaire/confirmation-screens";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { SelectOption } from "@/components/select-option";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useLogActivity } from "@/hooks/use-activity-log";
import { useLoggedEntry } from "@/hooks/use-logged-entry";
import { useProfile } from "@/hooks/use-profile";
import { goalStartDay } from "@/lib/goal-start";
import { alertLogNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

type TrackingMode = "log_duration" | "live_timer";
type Phase = "form" | "exempt";


export function TahajjudQuestionnaire({
  configId,
  config,
}: Readonly<{
  configId: string;
  config: UserDeedConfig | undefined;
}>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const { data: profile } = useProfile();

  const isFemale = profile?.gender === "female";

  const [isExempt, setIsExempt] = useState(false);
  const [selectedMode, setSelectedMode] = useState<TrackingMode | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, "0"),
    String(selectedDate.getDate()).padStart(2, "0"),
  ].join("-");


  // A live timer can only be for tonight; an earlier day is entered by hand.
  const isToday = selectedDate.toDateString() === new Date().toDateString();
  const mode = !isToday && selectedMode === "live_timer" ? null : selectedMode;

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    setIsExempt(isFemale && entry?.status === "exempt");
  });

  function reloadAuthSession() {
    if (user?.has_activity) return;
    retryRestore();
  }

  function handleSubmit() {
    if (isExempt) {
      logActivity(
        {
          category_id: config?.category_id.id ?? "",
          user_deed_config_id: configId,
          date: dateKey,
          status: "exempt",
        },
        {
          onSuccess: () => {
            reloadAuthSession();
            setPhase("exempt");
          },
          onError: alertLogNotSaved,
        },
      );
      return;
    }

    // Navigate to the chosen mode's screen
    const params = `configId=${configId}&categoryId=${config?.category_id.id ?? ""}&date=${dateKey}`;
    if (mode === "log_duration") {
      router.push(`/(questionnaire)/tahajjud-log?${params}`);
    } else {
      router.push(`/(questionnaire)/tahajjud-live?configId=${configId}&categoryId=${config?.category_id.id ?? ""}`);
    }
  }

  if (phase === "exempt") {
    return (
      <ExemptConfirmation
        onUpdateAnother={() => router.replace("/(tabs)/goals")}
        onGoHome={() => router.replace("/(tabs)/")}
      />
    );
  }

  const canSubmit = isExempt || mode !== null;

  return (
    <QuestionnaireShell
      isExempt={isExempt}
      showExemption={isFemale}
      onExemptChange={setIsExempt}
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={canSubmit}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
      footer={
        isExempt ? undefined : (
          <ThemedButton
            label={t("setup.continue")}
            onPress={handleSubmit}
            disabled={isPending || !canSubmit}
            fullWidth
          />
        )
      }
    >
      <View style={styles.section}>
        <ThemedText style={styles.sectionTitle}>
          {t("questionnaire.tahajjud.trackingMethodTitle")}
        </ThemedText>
        <ThemedText style={styles.sectionSubtitle}>
          {t("questionnaire.tahajjud.trackingMethodSubtitle")}
        </ThemedText>

        <View style={styles.modeList}>
          <SelectOption
            label={t("questionnaire.tahajjud.logDuration")}
            description={t("questionnaire.tahajjud.logDurationDesc")}
            selected={mode === "log_duration"}
            onPress={() => setSelectedMode("log_duration")}
          />
          {isToday ? (
            <SelectOption
              label={t("questionnaire.tahajjud.liveTimer")}
              description={t("questionnaire.tahajjud.liveTimerDesc")}
              selected={mode === "live_timer"}
              onPress={() => setSelectedMode("live_timer")}
            />
          ) : null}
        </View>
      </View>
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: 26,
    color: Palette.white,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  modeList: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
