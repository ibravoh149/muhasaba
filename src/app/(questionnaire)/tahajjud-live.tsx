import { useTranslation } from "react-i18next";

import { Stack, useLocalSearchParams } from "expo-router";

import { TahajjudLiveTimer } from "@/components/questionnaire/tahajjud-live-timer";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";

export default function TahajjudLiveScreen() {
  const { t } = useTranslation();
  const { configId } = useLocalSearchParams<{
    configId: string;
    categoryId: string;
  }>();

  const { data: configs } = useUserDeedConfigs();
  const config = configs?.find((c) => c.id === configId);

  return (
    <>
      <Stack.Screen options={{ title: t("questionnaire.tahajjud.liveTimerTitle") }} />
      {configId && configs && (
        <TahajjudLiveTimer configId={configId} config={config} />
      )}
    </>
  );
}
