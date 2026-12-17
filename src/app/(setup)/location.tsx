import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import * as Location from "expo-location";
import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { AuthBackground } from "@/components/auth-background";
import { BrandLogo } from "@/components/brand-logo";
import { LocationSheet } from "@/components/location-sheet";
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

export default function SetupLocationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locationSet, setLocationDone, user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    if (locationSet) router.replace("/(setup)/goals");
  }, [locationSet, router]);

  async function handleCurrentLocation() {
    setIsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          t("setup.locationDeniedTitle"),
          t("location.deniedUseSearch"),
          [
            { text: t("location.chooseCity"), onPress: () => setShowSearch(true) },
            {
              text: t("setup.openSettings"),
              onPress: () => Linking.openSettings(),
            },
          ],
        );
        return;
      }

      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api.patch("/users/profile", {
        location: {
          latitude: coords.latitude,
          longitude: coords.longitude,
          timezone,
        },
        first_name: user?.firstName,
        last_name: user?.lastName,
      });

      setLocationDone();
      router.push("/(setup)/goals");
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
          <SetupProgress step={2} total={4} />
          <ThemedText type="subtitle" style={styles.title}>
            {t("setup.setYourLocation")}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {t("setup.locationSubtitle")}
          </ThemedText>
        </View>

        <View>
          <ThemedButton
            label={t("setup.useCurrentLocation")}
            onPress={handleCurrentLocation}
            loading={isLoading}
            icon={
              <Ionicons name="location-outline" size={18} color={Palette.white} />
            }
          />
          <Pressable onPress={() => setShowSearch(true)} hitSlop={8} style={styles.searchLink}>
            <ThemedText style={styles.searchLinkLabel}>{t("location.chooseCity")}</ThemedText>
          </Pressable>
        </View>
      </View>
      <LocationSheet visible={showSearch} onClose={() => setShowSearch(false)} />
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
  },
  searchLink: {
    alignSelf: "center",
    marginTop: Spacing.md,
  },
  searchLinkLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade4,
  },
  logo: {
    fontFamily: Fonts.display,
    fontSize: FontSizes.sm,
    lineHeight: FontSizes.xxl * 1.4,
    textTransform: "uppercase",
    textAlign: "left",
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
});
