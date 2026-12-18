import { useTranslation } from "react-i18next";

import { Stack, useLocalSearchParams } from "expo-router";

import { TahajjudLogDuration } from "@/components/questionnaire/tahajjud-log-duration";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";

export default function TahajjudLogScreen() {
  const { t } = useTranslation();
  const { configId, date } = useLocalSearchParams<{
    configId: string;
    date: string;
  }>();

  const { data: configs } = useUserDeedConfigs();
  const config = configs?.find((c) => c.id === configId);

  // A bare YYYY-MM-DD parses as UTC, which is the day before in the Americas.
  const [y, m, d] = (date ?? "").split("-").map(Number);
  const initialDate = y && m && d ? new Date(y, m - 1, d) : new Date();

  return (
    <>
      <Stack.Screen options={{ title: t("questionnaire.tahajjud.logDurationTitle") }} />
      {configId && configs && (
        <TahajjudLogDuration
          configId={configId}
          config={config}
          initialDate={initialDate}
        />
      )}
    </>
  );
}
