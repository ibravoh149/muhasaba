import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from "@/constants/theme";
import { useUpdateDeedCategory } from "@/hooks/use-deed-configs";

import { GoalConfigShell } from "./goal-config-shell";
import { SuccessModal } from "./success-modal";

export function JumaatConfig({
  configId,
}: Readonly<{ configId: string }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const [showSuccess, setShowSuccess] = useState(false);

  async function handleSubmit() {
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: "jumaat",
      jumaat: { target: 1 },
    });
    setShowSuccess(true);
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="jumaat"
        footer={
          <>
            {updateMutation.isError && (
              <ThemedText style={styles.errorText}>{t("common.error")}</ThemedText>
            )}
            <ThemedButton
              label={updateMutation.isPending ? "" : t("goalConfig.setTarget")}
              onPress={handleSubmit}
              loading={updateMutation.isPending}
            />
          </>
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t("goalConfig.frequencyLabel")}</ThemedText>
          <ThemedText style={styles.subtitle}>{t("goalConfig.frequencyFixed")}</ThemedText>
          <View style={styles.cardDisabled}>
            <ThemedText style={styles.cardLabel}>{t("goalConfig.everyWeek")}</ThemedText>
            <View style={styles.radioSelected}>
              <View style={styles.radioDot} />
            </View>
          </View>
        </View>
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t("goalConfig.targetSet", { name: t("goals.jumaat") })}
        onDone={() => {
          setShowSuccess(false);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  cardDisabled: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    opacity: 0.5,
  },
  cardLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  radioSelected: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: "#E05252",
    textAlign: "center",
  },
});
