import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { AuthBackground } from "@/components/auth-background";
import { BrandLogo } from "@/components/brand-logo";
import { SelectOption } from "@/components/select-option";
import { SetupProgress } from "@/components/setup-progress";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { api } from "@/lib/api";
import { getApiError } from "@/lib/api-error";

type Gender = "male" | "female";

export default function SetupGenderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const [selected, setSelected] = useState<Gender | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleContinue() {
    if (!selected) return;
    setIsLoading(true);
    try {
      await api.patch("/users/profile", {
        gender: selected,
        first_name: user?.firstName,
        last_name: user?.lastName,
      });
      router.push("/(setup)/location");
    } catch (e) {
      Alert.alert(t("common.error"), t(getApiError(e) as never));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthBackground variant="right">
      <View style={styles.container}>
        <View style={styles.body}>
          <BrandLogo />
          <ThemedText style={styles.logo}>{t("common.appName")}</ThemedText>
          <SetupProgress step={1} total={4} />
          <ThemedText type="subtitle" style={styles.title}>
            {t("setup.selectGender")}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {t("setup.genderSubtitle")}
          </ThemedText>

          <View style={styles.options}>
            <SelectOption
              label={t("auth.male")}
              selected={selected === "male"}
              onPress={() => setSelected("male")}
              icon={
                <Ionicons
                  name="male-outline"
                  size={20}
                  color={selected === "male" ? Palette.accent : Palette.base400}
                />
              }
            />
            <SelectOption
              label={t("auth.female")}
              selected={selected === "female"}
              onPress={() => setSelected("female")}
              icon={
                <Ionicons
                  name="female-outline"
                  size={20}
                  color={
                    selected === "female" ? Palette.accent : Palette.base400
                  }
                />
              }
            />
          </View>
        </View>

        <ThemedButton
          label={t("setup.continue")}
          onPress={handleContinue}
          loading={isLoading}
          disabled={!selected || isLoading}
        />
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.xxl,
    justifyContent: "space-between",
  },
  body: {
    gap: Spacing.md,
    alignItems: "center",
  },
  logo: {
    fontFamily: Fonts.display,
    fontSize: FontSizes.sm,
    lineHeight: FontSizes.xxl * 1.4,
    textTransform: "uppercase",
  },
  title: {
    fontSize: FontSizes.xl,
    textAlign: "center",
  },
  subtitle: {
    color: Palette.base400,
    fontSize: FontSizes.md,
    lineHeight: LineHeights.sm * 1.6,
    textAlign: "center",
  },
  options: {
    width: "100%",
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
});
