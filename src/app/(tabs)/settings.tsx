import { Children, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import Constants from "expo-constants";
import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { ChangePasswordSheet, EditNameSheet, FeedbackSheet } from "@/components/account-sheets";
import { BottomSheet } from "@/components/bottom-sheet";
import { DeleteAccountSheet } from "@/components/delete-account-sheet";
import { LocationSheet } from "@/components/location-sheet";
import { Appear, PressableScale } from "@/components/motion";
import { PersonAvatar } from "@/components/person-avatar";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  BottomTabInset,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import {
  LANGUAGE_LABELS,
  RETURN_TO_SETTINGS_KEY,
  SUPPORTED_LANGUAGES,
  useLanguage,
} from "@/context/language";
import { useProfile, useUpdateProfile } from "@/hooks/use-profile";
import { api } from "@/lib/api";
import { flipInRtl } from "@/lib/rtl";

function ProfileCard({ onEdit }: Readonly<{ onEdit: () => void }>) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const fullName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim();
  const location = [profile?.location?.city, profile?.location?.country].filter(Boolean).join(", ");

  return (
    <PressableScale
      style={({ pressed }) => [styles.profileCard, pressed && styles.rowPressed]}
      onPress={onEdit}
      accessibilityRole="button"
      accessibilityLabel={t("account.editName")}
    >
      <PersonAvatar uri={user?.avatar} name={fullName} size={52} />
      <View style={styles.profileText}>
        <ThemedText style={styles.profileName} numberOfLines={1}>{fullName}</ThemedText>
        {location ? <ThemedText style={styles.muted} numberOfLines={1}>{location}</ThemedText> : null}
      </View>
      <ThemedText style={styles.muted}>{t("settings.edit")}</ThemedText>
      <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
    </PressableScale>
  );
}

function Section({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  const rows = Children.toArray(children);
  return (
    <Appear>
      <ThemedText style={styles.sectionHeader}>{label}</ThemedText>
      {rows.map((row, index) => (
        <View key={(row as { key?: string }).key ?? index} style={index > 0 && styles.rowBorder}>
          {row}
        </View>
      ))}
    </Appear>
  );
}

type SettingsRowProps = Readonly<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  destructive?: boolean;
  value?: string;
  noArrow?: boolean;
}>;

function SettingsRow({ icon, label, onPress, destructive, value, noArrow }: SettingsRowProps) {
  return (
    <PressableScale
      scaleTo={0.985}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={20} color={destructive ? Palette.danger : Palette.base400} />
      <ThemedText style={[styles.rowLabel, destructive && styles.rowLabelDestructive]}>{label}</ThemedText>
      {value ? <ThemedText style={styles.muted}>{value}</ThemedText> : null}
      {destructive || noArrow ? null : (
        <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
      )}
    </PressableScale>
  );
}

function ToggleRow({
  icon,
  label,
  subtitle,
  isOn,
  onToggle,
}: Readonly<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle?: string;
  isOn: boolean;
  onToggle: () => void;
}>) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={20} color={Palette.base400} />
      <View style={styles.toggleTextGroup}>
        <ThemedText style={styles.rowLabelPlain}>{label}</ThemedText>
        {subtitle ? <ThemedText style={styles.muted}>{subtitle}</ThemedText> : null}
      </View>
      <Switch
        value={isOn}
        onValueChange={onToggle}
        trackColor={{ false: Palette.base700, true: Palette.primaryShade3 }}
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

  async function handleSelectLanguage(lang: (typeof SUPPORTED_LANGUAGES)[number]) {
    setShowLangSheet(false);
    // Saved to the account first: switching to or from Arabic reloads the app, and on the
    // way back in the account's language wins over the one kept on the phone.
    if (accessToken && user) {
      await api
        .patch("/users/profile", {
          first_name: user.firstName,
          last_name: user.lastName,
          language: lang,
        })
        .catch(() => {});
    }
    // Changing direction reloads the app; this brings the user back here afterwards.
    await AsyncStorage.setItem(RETURN_TO_SETTINGS_KEY, '1');
    const reloading = await setLanguage(lang).catch(() => false);
    if (!reloading) await AsyncStorage.removeItem(RETURN_TO_SETTINGS_KEY);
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
        contentContainerStyle={[styles.content, { paddingBottom: BottomTabInset + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText style={styles.title}>{t("settings.screenTitle")}</ThemedText>
        <ProfileCard onEdit={() => setShowNameSheet(true)} />

        <Section label={t("settings.preferences")}>
          <SettingsRow
            icon="language-outline"
            label={t("settings.language")}
            value={LANGUAGE_LABELS[language]}
            onPress={() => setShowLangSheet(true)}
          />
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
          <ToggleRow
            icon="eye-outline"
            label={t("settings.discoverability")}
            subtitle={t("settings.discoverabilityDesc")}
            isOn={discoverable}
            onToggle={handleDiscoverableChange}
          />
        </Section>

        <Section label={t("settings.account")}>
          {account?.has_password ? (
            <SettingsRow
              icon="key-outline"
              label={t("account.changePassword")}
              onPress={() => setShowPasswordSheet(true)}
            />
          ) : null}
          <SettingsRow icon="log-out-outline" label={t("auth.signOut")} onPress={handleSignOut} noArrow />
        </Section>

        <Section label={t("settings.help")}>
          <SettingsRow
            icon="chatbubble-ellipses-outline"
            label={t("account.feedback")}
            onPress={() => setShowFeedbackSheet(true)}
          />
        </Section>

        <Section label={t("settings.dangerZone")}>
          <SettingsRow
            icon="trash-outline"
            label={t("deleteAccount.title")}
            destructive
            onPress={() => setShowDeleteSheet(true)}
          />
        </Section>

        <ThemedText style={styles.version}>
          {t("settings.version", { version: Constants.expoConfig?.version ?? "" })}
        </ThemedText>
        <ThemedText style={styles.version}>{t("settings.cityDataCredit")}</ThemedText>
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
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, gap: Spacing.md + 2 },
  title: { fontFamily: Fonts.bold, fontSize: FontSizes.xl, lineHeight: 30, color: Palette.white },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm + 4,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.sm + 4,
  },
  profileText: { flex: 1, gap: 2 },
  profileName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  sectionHeader: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Palette.base400,
    marginBottom: Spacing.xs,
  },
  row: { flexDirection: "row", alignItems: "center", gap: Spacing.sm + 4, paddingVertical: Spacing.sm + 3 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  rowPressed: { opacity: 0.7 },
  rowLabel: { flex: 1, fontFamily: Fonts.medium, fontSize: 15, lineHeight: 20, color: Palette.white },
  rowLabelPlain: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 20, color: Palette.white },
  rowLabelDestructive: { color: Palette.danger },
  toggleTextGroup: { flex: 1, gap: 2 },
  version: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: "center",
  },
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scroll: {
    flex: 1,
  },

  // Profile card

  // Sections
  section: {
    gap: Spacing.sm,
  },

  // Card

  // Row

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
