import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import {
  ReflectionConfirmation,
  SuccessConfirmation,
} from "@/components/questionnaire/confirmation-screens";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { SelectOption } from "@/components/select-option";
import { ThemedText } from "@/components/themed-text";
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useQuranSession } from "@/context/quran-session-context";
import { useLogActivity } from "@/hooks/use-activity-log";
import { useLoggedEntry } from "@/hooks/use-logged-entry";
import { alertLogNotSaved } from "@/lib/log-error";
import { flipInRtl } from "@/lib/rtl";
import type { UserDeedConfig } from "@/types/deed";

const PAGE_PRESETS = ["0-2", "2-4", "4-6", "6-8"] as const;
const TIME_PRESETS = [5, 10, 15, 30] as const;

type Phase = "form" | "success" | "reflection";

function parseLower(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number.parseInt(value.split("-")[0], 10) || 0;
  return 0;
}

// ─── Stepper ────────────────────────────────────────────────────────────────

function Stepper({
  value,
  label,
  onChange,
}: Readonly<{ value: number; label: string; onChange: (n: number) => void }>) {
  return (
    <View style={styles.stepperRow}>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(Math.max(0, value - 1))} hitSlop={8}>
        <ThemedText style={styles.stepperSymbol}>−</ThemedText>
      </Pressable>
      <ThemedText style={styles.stepperValue}>{label}</ThemedText>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value + 1)} hitSlop={8}>
        <ThemedText style={styles.stepperSymbol}>+</ThemedText>
      </Pressable>
    </View>
  );
}

// ─── Option list ─────────────────────────────────────────────────────────────

function QuranOptionList({
  isPages,
  preset,
  isCustom,
  onSelectPreset,
  onSelectCustom,
}: Readonly<{
  isPages: boolean;
  preset: string | number | null;
  isCustom: boolean;
  onSelectPreset: (v: string | number) => void;
  onSelectCustom: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.optionList}>
      {isPages
        ? PAGE_PRESETS.map((p) => (
            <SelectOption
              key={p}
              label={t("goalConfig.quran.pages", { count: p })}
              selected={preset === p}
              onPress={() => onSelectPreset(p)}
            />
          ))
        : TIME_PRESETS.map((mins) => (
            <SelectOption
              key={mins}
              label={t("goalConfig.quran.mins", { count: mins })}
              selected={preset === mins}
              onPress={() => onSelectPreset(mins)}
            />
          ))}

      <Pressable
        style={[styles.customOption, isCustom && styles.customOptionSelected]}
        onPress={onSelectCustom}
      >
        <ThemedText style={styles.customLabel}>{t("goalConfig.quran.custom")}</ThemedText>
      </Pressable>
    </View>
  );
}

// ─── Read Quran button ────────────────────────────────────────────────────────

function ReadQuranButton({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useQuranSession();

  const unit = config?.config?.unit as "pages" | "minutes" | undefined;
  const mode = unit === "minutes" ? "minutes" : "pages";
  const target = String(config?.config?.target ?? "");
  const targetMin = String(parseLower(config?.config?.target));
  const categoryId = config?.category_id.id ?? "";

  const hasActiveSession = session?.configId === configId;

  function handlePress() {
    if (hasActiveSession) {
      router.push({
        pathname: "/(screens)/quran-reader",
        params: { configId, categoryId, mode, target, targetMin, startPage: String(session.currentPage) },
      });
    } else {
      router.push({
        pathname: "/(screens)/quran",
        params: { configId, categoryId, mode, target, targetMin },
      });
    }
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.readBtn, pressed && styles.readBtnPressed]}
      onPress={handlePress}
    >
      <Ionicons
        name={hasActiveSession ? "book" : "book-outline"}
        size={18}
        color={Palette.accent}
      />
      <ThemedText style={styles.readBtnLabel}>
        {hasActiveSession ? t("quranReader.continueReading") : t("quranReader.readNow")}
      </ThemedText>
      <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
    </Pressable>
  );
}

// ─── Main questionnaire ───────────────────────────────────────────────────────

export function QuranQuestionnaire({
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

  const unit = config?.config?.unit as "pages" | "minutes" | undefined;
  const isPages = unit !== "minutes";

  const [phase, setPhase] = useState<Phase>("form");
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [preset, setPreset] = useState<string | number | null>(null);
  const [custom, setCustom] = useState(0);
  const [isCustom, setIsCustom] = useState(false);

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, "0"),
    String(selectedDate.getDate()).padStart(2, "0"),
  ].join("-");

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const logged = entry?.value as { pages?: unknown; duration?: unknown } | null | undefined;
    const amount = Number(isPages ? logged?.pages : logged?.duration);
    const known = Number.isFinite(amount) && amount > 0;
    setPreset(null);
    setIsCustom(known);
    setCustom(known ? amount : 0);
  });

  const canSubmit = preset !== null || (isCustom && custom > 0);

  function buildValue(): Record<string, unknown> {
    if (isPages) return { pages: isCustom ? custom : preset };
    return { duration: isCustom ? custom : preset };
  }

  function metTarget(): boolean {
    const configTarget = config?.config?.target;
    const targetLower = parseLower(configTarget);
    const loggedLower = isCustom ? custom : parseLower(preset);
    return targetLower === 0 || loggedLower >= targetLower;
  }

  function reloadAuthSession() {
    if (user?.has_activity) return;
    retryRestore();
  }

  function handleSubmit() {
    logActivity(
      {
        category_id: config?.category_id.id ?? "",
        user_deed_config_id: configId,
        date: dateKey,
        value: buildValue(),
      },
      {
        onSuccess: () => {
          reloadAuthSession();
          setPhase(metTarget() ? "success" : "reflection");
        },
        onError: alertLogNotSaved,
      },
    );
  }

  function selectPreset(value: string | number) {
    setPreset(value);
    setIsCustom(false);
  }

  function selectCustom() {
    setPreset(null);
    setIsCustom(true);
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
  const question = isPages
    ? t("questionnaire.goalSubtitles.quranPages")
    : t("questionnaire.goalSubtitles.quranTime");
  const stepperLabel = isPages
    ? t("goalConfig.quran.pages", { count: custom })
    : t("goalConfig.quran.mins", { count: custom });

  return (
    <QuestionnaireShell
      goalName={goalName}
      goalSubtitle={t("questionnaire.goalSubtitles.quran")}
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={canSubmit}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
    >
      <ReadQuranButton configId={configId} config={config} />

      <ThemedText style={styles.question}>{question}</ThemedText>

      <QuranOptionList
        isPages={isPages}
        preset={preset}
        isCustom={isCustom}
        onSelectPreset={selectPreset}
        onSelectCustom={selectCustom}
      />

      {isCustom && (
        <View style={styles.stepperSection}>
          <ThemedText style={styles.stepperLabel}>
            {t("questionnaire.goalSubtitles.quranCustomLabel")}
          </ThemedText>
          <View style={styles.stepperDivider} />
          <Stepper value={custom} label={stepperLabel} onChange={setCustom} />
        </View>
      )}
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  question: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  optionList: {
    gap: Spacing.xs,
  },
  customOption: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: "transparent",
  },
  customOptionSelected: {
    borderColor: Palette.accent,
  },
  customLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  stepperSection: {
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  stepperLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
  },
  stepperDivider: {
    height: 1,
    backgroundColor: Palette.primaryShade1,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  stepperBtn: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base600,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperSymbol: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  stepperValue: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
    lineHeight: FontSizes.xxl + 10,
    color: Palette.white,
    flex: 1,
    textAlign: "center",
  },

  // Read button
  readBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.secondaryTint,
  },
  readBtnPressed: {
    opacity: 0.7,
  },
  readBtnLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
});
