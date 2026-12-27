import { useTranslation } from "react-i18next";

import { Stack, useLocalSearchParams } from "expo-router";

import { AdhkarQuestionnaire } from "@/components/questionnaire/adhkar-questionnaire";
import { AlmsQuestionnaire } from "@/components/questionnaire/alms-questionnaire";
import { FastingQuestionnaire } from "@/components/questionnaire/fasting-questionnaire";
import { JumaatQuestionnaire } from "@/components/questionnaire/jumaat-questionnaire";
import { KindnessQuestionnaire } from "@/components/questionnaire/kindness-questionnaire";
import { KinshipQuestionnaire } from "@/components/questionnaire/kinship-questionnaire";
import { LearningQuestionnaire } from "@/components/questionnaire/learning-questionnaire";
import { MemorizationQuestionnaire } from "@/components/questionnaire/memorization-questionnaire";
import { PrayerQuestionnaire } from "@/components/questionnaire/prayer-questionnaire";
import { QuranQuestionnaire } from "@/components/questionnaire/quran-questionnaire";
import { TahajjudQuestionnaire } from "@/components/questionnaire/tahajjud-questionnaire";
import { VisitingQuestionnaire } from "@/components/questionnaire/visiting-questionnaire";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";

export default function QuestionnaireScreen() {
  const { t } = useTranslation();
  const { categoryId, categoryKey } = useLocalSearchParams<{
    categoryId: string;
    categoryKey: string;
  }>();

  const { data: configs } = useUserDeedConfigs();

  const config = configs?.find((c) => c.id === categoryId);
  const screenTitle = categoryKey ? t(`goals.${categoryKey}`) : "";

  let content: React.ReactNode = null;
  if (categoryKey && categoryId && configs) {
    switch (categoryKey) {
      case "fard":
      case "nawafil":
        content = <PrayerQuestionnaire configId={categoryId} categoryKey={categoryKey} config={config} />;
        break;
      case "jumaat":
        content = <JumaatQuestionnaire configId={categoryId} config={config} />;
        break;
      case "tahajjud":
        content = <TahajjudQuestionnaire configId={categoryId} config={config} />;
        break;
      case "quran":
        content = <QuranQuestionnaire configId={categoryId} config={config} />;
        break;
      case "fasting":
        content = <FastingQuestionnaire configId={categoryId} config={config} />;
        break;
      case "islamicLearning":
        content = <LearningQuestionnaire configId={categoryId} config={config} />;
        break;
      case "adhkar":
        content = <AdhkarQuestionnaire configId={categoryId} config={config} />;
        break;
      case "kinship":
        content = <KinshipQuestionnaire configId={categoryId} config={config} />;
        break;
      case "almsGiving":
        content = <AlmsQuestionnaire configId={categoryId} config={config} />;
        break;
      case "memorization":
        content = <MemorizationQuestionnaire configId={categoryId} config={config} />;
        break;
      case "kindness":
        content = <KindnessQuestionnaire configId={categoryId} config={config} />;
        break;
      case "visitation":
        content = <VisitingQuestionnaire configId={categoryId} config={config} />;
        break;
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: screenTitle }} />
      {content}
    </>
  );
}
