import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import {
  ExemptConfirmation,
  ReflectionConfirmation,
  SuccessConfirmation,
} from "@/components/questionnaire/confirmation-screens";
import { PrayerCheckList } from "@/components/questionnaire/prayer-check-list";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { useAuth } from "@/context/auth";
import { useLogActivity } from "@/hooks/use-activity-log";
import { useLoggedEntry } from "@/hooks/use-logged-entry";
import { useProfile } from "@/hooks/use-profile";
import { goalStartDay } from "@/lib/goal-start";
import { alertLogNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

type Phase = "form" | "exempt" | "success" | "reflection";

const FARD_PRAYERS = ["fajr", "duhr", "asr", "maghrib", "isha"] as const;

// Older goals and logs spell the noon prayer "dhuhr".
const noonName = (prayer: string) => (prayer === "dhuhr" ? "duhr" : prayer);

const ALL_NAWAFIL_PRAYERS = [
  "sunnah_fajr",
  "sunnah_duhr_before",
  "sunnah_duhr_after",
  "sunnah_asr",
  "sunnah_asr_after",
  "sunnah_maghrib",
  "sunnah_isha_before",
  "sunnah_isha_after",
  "witr",
] as const;

function sortByCanonicalOrder(prayers: string[], canonical: readonly string[]): string[] {
  const rank = new Map(canonical.map((k, i) => [k, i]));
  // Older goals store the noon prayer as "dhuhr".
  const rankOf = (key: string) => rank.get(key.replace('dhuhr', 'duhr')) ?? 999;
  return [...prayers].sort((a, b) => rankOf(a) - rankOf(b));
}

export function PrayerQuestionnaire({
  configId,
  categoryKey,
  config,
}: Readonly<{
  configId: string;
  categoryKey: "fard" | "nawafil";
  config: UserDeedConfig | undefined;
}>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: profile } = useProfile();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();

  const isFemale = profile?.gender === "female";
  const showExemption = isFemale;

  const configuredPrayers = sortByCanonicalOrder(
    (config?.config as { prayers?: string[] })?.prayers ??
      (categoryKey === "fard" ? [...FARD_PRAYERS] : [...ALL_NAWAFIL_PRAYERS]),
    categoryKey === "fard" ? FARD_PRAYERS : ALL_NAWAFIL_PRAYERS,
  );

  const [isExempt, setIsExempt] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [noneSelected, setNoneSelected] = useState(false);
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

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const logged = (entry?.value as { prayers?: string[] } | null | undefined)?.prayers ?? [];
    const kept = configuredPrayers.filter((p) => logged.map(noonName).includes(noonName(p)));
    const exempt = entry?.status === "exempt";
    setIsExempt(showExemption && exempt);
    setSelected(new Set(kept));
    setNoneSelected(!!entry && !exempt && logged.length === 0);
  });

  function toggleNone() {
    setSelected(new Set());
    setNoneSelected((prev) => !prev);
  }

  function togglePrayer(key: string) {
    setNoneSelected(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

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

    const allMet = configuredPrayers.length > 0 && configuredPrayers.every((p) => selected.has(p));

    logActivity(
      {
        category_id: config?.category_id.id ?? "",
        user_deed_config_id: configId,
        date: dateKey,
        value: { prayers: [...selected] },
      },
      {
        onSuccess: () => {
          setPhase(allMet ? "success" : "reflection");
          reloadAuthSession();
        },
        onError: alertLogNotSaved,
      },
    );
  }


  if (phase === "exempt") {
    return (
      <ExemptConfirmation
        onUpdateAnother={() => router.replace("/(tabs)/goals")}
        onGoHome={() => router.replace("/(tabs)/")}
      />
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

  return (
    <QuestionnaireShell
      isExempt={isExempt}
      showExemption={showExemption}
      onExemptChange={setIsExempt}
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={isExempt || noneSelected || selected.size > 0}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      {configuredPrayers.length > 0 && (
        <PrayerCheckList
          sectionTitle={t("questionnaire.howWasConsistency")}
          sectionSubtitle={t("questionnaire.choosePerformed")}
          prayers={configuredPrayers}
          selected={selected}
          onToggle={togglePrayer}
          noneSelected={noneSelected}
          onNoneToggle={toggleNone}
        />
      )}
    </QuestionnaireShell>
  );
}
