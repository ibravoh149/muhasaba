import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { InfoCard } from "@/components/info-card";
import {
  ExemptConfirmation,
  ReflectionConfirmation,
  SuccessConfirmation,
} from "@/components/questionnaire/confirmation-screens";
import { JumaatCheckList } from "@/components/questionnaire/jumaat-check-list";
import { QuestionnaireShell } from "@/components/questionnaire/questionnaire-shell";
import { useAuth } from "@/context/auth";
import { useLogActivity } from "@/hooks/use-activity-log";
import { useLoggedEntry } from "@/hooks/use-logged-entry";
import { useProfile } from "@/hooks/use-profile";
import { alertLogNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

type Phase = "form" | "exempt" | "success" | "reflection";

export function JumaatQuestionnaire({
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
  const [attended, setAttended] = useState<boolean | null>(null);
  const [selectedRituals, setSelectedRituals] = useState<Set<string>>(new Set());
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
    const logged = entry?.value as { attended?: boolean; rituals?: string[] } | null | undefined;
    setIsExempt(isFemale && entry?.status === "exempt");
    setAttended(typeof logged?.attended === "boolean" ? logged.attended : null);
    setSelectedRituals(new Set(logged?.rituals ?? []));
  });

  function toggleRitual(key: string) {
    setSelectedRituals((prev) => {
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

    logActivity(
      {
        category_id: config?.category_id.id ?? "",
        user_deed_config_id: configId,
        date: dateKey,
        value: { attended: attended!, rituals: [...selectedRituals] },
      },
      {
        onSuccess: () => {
          setPhase(attended ? "success" : "reflection");
          reloadAuthSession();
        },
        onError: alertLogNotSaved,
      },
    );
  }

  const isFriday = selectedDate.getDay() === 5;
  const goalName = config ? t(`goals.${config.category_id.key}`) : "";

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
      goalName={goalName}
      goalSubtitle={t("questionnaire.goalSubtitles.jumaat")}
      isExempt={isExempt}
      showExemption={isFemale}
      onExemptChange={setIsExempt}
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={isFriday && (isExempt || attended !== null)}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
    >
      {!isFriday && (
        <InfoCard
          type="warning"
          icon="calendar-outline"
          title={t("questionnaire.jumaat.notFridayTitle")}
          description={t("questionnaire.jumaat.notFriday")}
        />
      )}
      <JumaatCheckList
        attended={attended}
        onAttendedChange={setAttended}
        selectedRituals={selectedRituals}
        onRitualToggle={toggleRitual}
      />
    </QuestionnaireShell>
  );
}
