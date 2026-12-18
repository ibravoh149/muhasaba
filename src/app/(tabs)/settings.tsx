import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import Constants from "expo-constants";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { ChangePasswordSheet, EditNameSheet, FeedbackSheet } from "@/components/account-sheets";
import { BottomSheet } from "@/components/bottom-sheet";
import { DeleteAccountSheet } from "@/components/delete-account-sheet";
import { LocationSheet } from "@/components/location-sheet";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  BottomTabInset,
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  useLanguage,
} from "@/context/language";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { api } from "@/lib/api";
import { flipInRtl } from "@/lib/rtl";

function ProfileCard() {
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();
  const fullName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim();

  const location = [profile?.location?.city, profile?.location?.country]
    .filter(Boolean)
    .join(", ");

  return (
    <LinearGradient
      colors={[Palette.primaryShade1, Palette.background]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.profileCard}
    >
      <Image
        source={require("@/assets/images/cut-moon.png")}
        style={styles.moonDecor}
        contentFit="contain"
      />
      <View style={styles.avatarRing}>
        {user?.avatar ? (
          <Image
            source={{ uri: user.avatar }}
            style={styles.avatarImage}
            contentFit="cover"
          />
        ) : (
          <LinearGradient
            colors={[Palette.primaryShade4, Palette.primary]}
            style={styles.avatarGradient}
          >
            <ThemedText style={styles.avatarInitials}>{initials}</ThemedText>
          </LinearGradient>
        )}
      </View>
      <ThemedText style={styles.profileName}>{fullName}</ThemedText>
      {location ? (
        <View style={styles.locationRow}>
          <Ionicons
            name="location-outline"
            size={12}
            color={Palette.primaryShade4}
          />
          <ThemedText style={styles.locationText}>{location}</ThemedText>
        </View>
      ) : null}
    </LinearGradient>
  );
}

function SectionHeader({ label }: Readonly<{ label: string }>) {
  return <ThemedText style={styles.sectionHeader}>{label}</ThemedText>;
}

type SettingsRowProps = Readonly<{
  icon: string;
  label: string;
  onPress?: () => void;
  destructive?: boolean;
  value?: string;
}>;

function SettingsRow({ icon, label, onPress, destructive, value }: SettingsRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
    >
      <View style={[styles.rowIcon, destructive && styles.rowIconDestructive]}>
        <Ionicons
          name={icon as never}
          size={18}
          color={destructive ? "#EF4444" : Palette.primaryShade4}
        />
      </View>
      <ThemedText style={[styles.rowLabel, destructive && styles.rowLabelDestructive]}>
        {label}
      </ThemedText>
      {value ? (
        <View style={styles.rowValueGroup}>
          <ThemedText style={styles.rowValue}>{value}</ThemedText>
          <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
        </View>
      ) : null}
    </Pressable>
  );
}

function ToggleRow({
  icon,
  label,
  subtitle,
  isOn,
  onToggle,
}: Readonly<{
  icon: string;
  label: string;
  subtitle?: string;
  isOn: boolean;
  onToggle: () => void;
}>) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleIcon}>
        <Ionicons name={icon as never} size={18} color={Palette.primaryShade4} />
      </View>
      <View style={styles.toggleTextGroup}>
        <ThemedText style={styles.toggleLabel}>{label}</ThemedText>
        {subtitle ? (
          <ThemedText style={styles.toggleSubtitle}>{subtitle}</ThemedText>
        ) : null}
      </View>
      <Switch
        value={isOn}
        onValueChange={onToggle}
        trackColor={{ false: Palette.base700, true: Palette.primary }}
        thumbColor={Palette.white}
        ios_backgroundColor={Palette.base700}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { signOut, accessToken, user } = useAuth();
  const { language, setLanguage } = useLanguage();
  const router = useRouter();
  const [showLangSheet, setShowLangSheet] = useState(false);
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [showNameSheet, setShowNameSheet] = useState(false);
  const [showPasswordSheet, setShowPasswordSheet] = useState(false);
  const [showFeedbackSheet, setShowFeedbackSheet] = useState(false);
  const { data: account } = useQuery({
    queryKey: ["account"],
    queryFn: async () => (await api.get<{ has_password: boolean }>("/users/account")).data,
  });

  const { data: profile } = useProfile();
  const { mutate: updateProfile } = useUpdateProfile();

  const discoverable = profile?.is_discoverable ?? false;

  function handleDiscoverableChange() {
    updateProfile({ is_discoverable: !discoverable });
  }

  function handleSelectLanguage(lang: (typeof SUPPORTED_LANGUAGES)[number]) {
    if (accessToken && user) {
      api
        .patch("/users/profile", {
          first_name: user.firstName,
          last_name: user.lastName,
          language: lang,
        })
        .catch(() => {});
    }
    setLanguage(lang).catch(() => {});
    setShowLangSheet(false);
  }

  function handleSignOut() {
    Alert.alert(
      t("settings.signOutConfirmTitle"),
      t("settings.signOutConfirmMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("auth.signOut"),
          style: "destructive",
          onPress: () => signOut().catch(() => {}),
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: BottomTabInset + Spacing.xl }}
        showsVerticalScrollIndicator={false}
      >
        <ProfileCard />

        <View style={styles.sections}>
          <View style={styles.section}>
            <SectionHeader label={t("settings.language")} />
            <View style={styles.card}>
              <SettingsRow
                icon="language-outline"
                label={t("settings.language")}
                value={LANGUAGE_LABELS[language]}
                onPress={() => setShowLangSheet(true)}
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader label={t("settings.preferences")} />
            <View style={styles.card}>
              <SettingsRow
                icon="notifications-outline"
                label={t("settings.notifications")}
                onPress={() => router.push("/(screens)/notifications")}
              />
              <SettingsRow
                icon="location-outline"
                label={t("location.title")}
                value={profile?.location?.city ?? t("location.notSet")}
                onPress={() => setShowLocationSheet(true)}
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader label={t("settings.privacy")} />
            <View style={styles.card}>
              <ToggleRow
                icon="eye-outline"
                label={t("settings.discoverability")}
                subtitle={t("settings.discoverabilityDesc")}
                isOn={discoverable}
                onToggle={handleDiscoverableChange}
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader label={t("settings.account")} />
            <View style={styles.card}>
              <SettingsRow
                icon="person-outline"
                label={t("account.editName")}
                onPress={() => setShowNameSheet(true)}
              />
              {account?.has_password ? (
                <SettingsRow
                  icon="key-outline"
                  label={t("account.changePassword")}
                  onPress={() => setShowPasswordSheet(true)}
                />
              ) : null}
              <SettingsRow
                icon="chatbubble-ellipses-outline"
                label={t("account.feedback")}
                onPress={() => setShowFeedbackSheet(true)}
              />
              <SettingsRow
                icon="log-out-outline"
                label={t("auth.signOut")}
                destructive
                onPress={handleSignOut}
              />
              <SettingsRow
                icon="trash-outline"
                label={t("deleteAccount.title")}
                destructive
                onPress={() => setShowDeleteSheet(true)}
              />
            </View>
          </View>

          <ThemedText style={styles.version}>
            {t("settings.version", { version: Constants.expoConfig?.version ?? "" })}
          </ThemedText>
        </View>
      </ScrollView>

      <LocationSheet visible={showLocationSheet} onClose={() => setShowLocationSheet(false)} />
      <DeleteAccountSheet visible={showDeleteSheet} onClose={() => setShowDeleteSheet(false)} />
      <EditNameSheet visible={showNameSheet} onClose={() => setShowNameSheet(false)} />
      <ChangePasswordSheet visible={showPasswordSheet} onClose={() => setShowPasswordSheet(false)} />
      <FeedbackSheet visible={showFeedbackSheet} onClose={() => setShowFeedbackSheet(false)} />
      <BottomSheet
        visible={showLangSheet}
        onClose={() => setShowLangSheet(false)}
        title={t("settings.language")}
        maxHeight={320}
      >
        <View style={styles.langList}>
          {SUPPORTED_LANGUAGES.map((lang, index) => (
            <View key={lang}>
              <Pressable
                style={({ pressed }) => [styles.langRow, pressed && styles.langRowPressed]}
                onPress={() => handleSelectLanguage(lang)}
              >
                <ThemedText style={styles.langLabel}>{LANGUAGE_LABELS[lang]}</ThemedText>
                <View style={[styles.radio, language === lang && styles.radioSelected]}>
                  {language === lang && <View style={styles.radioDot} />}
                </View>
              </Pressable>
              {index < SUPPORTED_LANGUAGES.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scroll: {
    flex: 1,
  },

  // Profile card
  profileCard: {
    alignItems: "center",
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    overflow: "hidden",
  },
  moonDecor: {
    position: "absolute",
    top: -20,
    right: -20,
    width: 140,
    height: 140,
    opacity: 0.08,
  },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Palette.primary,
    padding: 3,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.full,
  },
  avatarGradient: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  profileName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: "center",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  locationText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade4,
    lineHeight: LineHeights.xs,
  },

  // Sections
  sections: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
  },
  version: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: "center",
  },
  sectionHeader: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    paddingHorizontal: Spacing.xs,
  },

  // Card
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },

  // Row
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  rowPressed: {
    backgroundColor: Palette.secondaryTint,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.secondaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  rowIconDestructive: {
    backgroundColor: "rgba(239,68,68,0.12)",
  },
  rowLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  rowLabelDestructive: {
    color: "#EF4444",
  },
  rowValueGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  rowValue: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  toggleIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.secondaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleTextGroup: {
    flex: 1,
    gap: 2,
  },
  toggleLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  toggleSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // Language sheet
  langList: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
  },
  langRowPressed: {
    opacity: 0.6,
  },
  langLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.primaryShade1,
    marginLeft: Spacing.xs,
  },
});
