import { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import DateTimePicker from "@react-native-community/datetimepicker";

import { Stack } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { BottomSheet } from "@/components/bottom-sheet";
import { InfoCard } from "@/components/info-card";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  BottomTabInset,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAdhanSettings } from "@/hooks/use-adhan-settings";
import {
  useNotificationSettings,
  useUpdateNotificationSettings,
} from "@/hooks/use-notification-settings";
import { useNotificationsAllowed } from "@/hooks/use-notifications-allowed";
import type { PrayerKey } from "@/hooks/use-prayer-times";
import {
  cancelDailyReminder,
  requestNotificationPermission,
  scheduleDailyReminder,
} from "@/lib/notifications";
import { flipInRtl } from "@/lib/rtl";

function defaultTime() {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  return d;
}

// ─── Shared row ──────────────────────────────────────────────────────────────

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
      <View style={styles.rowIcon}>
        <Ionicons
          name={icon as never}
          size={18}
          color={Palette.primaryShade4}
        />
      </View>
      <View style={styles.rowTextGroup}>
        <ThemedText style={styles.rowLabel}>{label}</ThemedText>
        {subtitle ? (
          <ThemedText style={styles.rowSubtitle}>{subtitle}</ThemedText>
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

// ─── Daily reminder section ───────────────────────────────────────────────────

function DailyReminderSection() {
  const { t } = useTranslation();
  const { data: settings } = useNotificationSettings();
  const { mutateAsync: updateSettings } = useUpdateNotificationSettings();

  const [isOn, setIsOn] = useState(false);
  const [time, setTime] = useState(defaultTime);
  const [pendingTime, setPendingTime] = useState(defaultTime);
  const [showSheet, setShowSheet] = useState(false);
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!settings) return;
    setIsOn(settings.notification?.daily_notification?.is_on ?? false);
    const cfg = settings.notification?.daily_notification?.daily_notification_config;
    if (cfg) {
      const d = new Date();
      d.setHours(cfg.notification_time.hour, cfg.notification_time.minute, 0, 0);
      setTime(d);
      setPendingTime(d);
    }
  }, [settings]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function toggle() {
    const next = !isOn;
    if (next) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert(
          t("notifications.permissionRequired"),
          t("notifications.permissionMessage"),
          [
            { text: t("common.cancel"), style: "cancel" },
            {
              text: t("setup.openSettings"),
              onPress: () => Linking.openSettings(),
            },
          ],
        );
        return;
      }
      await scheduleDailyReminder(
        time.getHours(),
        time.getMinutes(),
        t("notifications.dailyReminderTitle"),
        t("notifications.dailyReminderBody"),
      );
    } else {
      await cancelDailyReminder();
    }
    setIsOn(next);
    await updateSettings({
      daily_notification: {
        is_on: next,
        ...(next
          ? {
              daily_notification_config: {
                notification_time: {
                  hour: time.getHours(),
                  minute: time.getMinutes(),
                },
              },
            }
          : {}),
      },
    }).catch(() => {});
  }

  async function applyTime() {
    setTime(pendingTime);
    setShowSheet(false);
    if (!isOn) return;
    await scheduleDailyReminder(
      pendingTime.getHours(),
      pendingTime.getMinutes(),
      t("notifications.dailyReminderTitle"),
      t("notifications.dailyReminderBody"),
    );
    await updateSettings({
      daily_notification: {
        is_on: true,
        daily_notification_config: {
          notification_time: {
            hour: pendingTime.getHours(),
            minute: pendingTime.getMinutes(),
          },
        },
      },
    }).catch(() => {});
  }

  async function applyAndroidTime(_: unknown, selected: Date | undefined) {
    setShowAndroidPicker(false);
    if (!selected) return;
    setTime(selected);
    setPendingTime(selected);
    if (!isOn) return;
    await scheduleDailyReminder(
      selected.getHours(),
      selected.getMinutes(),
      t("notifications.dailyReminderTitle"),
      t("notifications.dailyReminderBody"),
    );
    await updateSettings({
      daily_notification: {
        is_on: true,
        daily_notification_config: {
          notification_time: {
            hour: selected.getHours(),
            minute: selected.getMinutes(),
          },
        },
      },
    }).catch(() => {});
  }

  const formattedTime = time.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <>
      <View style={styles.card}>
        <ToggleRow
          icon="notifications-outline"
          label={t("notifications.dailyReminder")}
          subtitle={t("notifications.dailyReminderSubtitle")}
          isOn={isOn}
          onToggle={toggle}
        />
        {isOn && (
          <>
            <View style={styles.divider} />
            <Pressable
              style={styles.timeRow}
              onPress={() =>
                Platform.OS === "ios"
                  ? setShowSheet(true)
                  : setShowAndroidPicker(true)
              }
            >
              <ThemedText style={styles.timeLabel}>
                {t("notifications.reminderTime")}
              </ThemedText>
              <View style={styles.timeValueGroup}>
                <ThemedText style={styles.timeValue}>
                  {formattedTime}
                </ThemedText>
                <Ionicons
                  name="chevron-forward-outline"
                  size={16}
                  color={Palette.base500}
                  style={flipInRtl}
                />
              </View>
            </Pressable>
          </>
        )}
      </View>

      <BottomSheet
        visible={showSheet}
        onClose={() => setShowSheet(false)}
        title={t("notifications.reminderTime")}
        maxHeight={360}
      >
        <View style={styles.pickerWrapper}>
          <DateTimePicker
            value={pendingTime}
            mode="time"
            display="spinner"
            onValueChange={(_, d) => d && setPendingTime(d)}
            textColor={Palette.white}
            themeVariant="dark"
            style={styles.picker}
          />
          <ThemedButton
            label={t("common.save")}
            onPress={applyTime}
            fullWidth
          />
        </View>
      </BottomSheet>

      {showAndroidPicker && (
        <DateTimePicker
          value={time}
          mode="time"
          display="default"
          onValueChange={applyAndroidTime}
          onDismiss={() => setShowAndroidPicker(false)}
        />
      )}
    </>
  );
}

// ─── Prayer adhan section ─────────────────────────────────────────────────────

const PRAYERS: { key: PrayerKey; icon: string }[] = [
  { key: "fajr", icon: "partly-sunny-outline" },
  { key: "dhuhr", icon: "sunny-outline" },
  { key: "asr", icon: "cloud-outline" },
  { key: "maghrib", icon: "cloudy-outline" },
  { key: "isha", icon: "moon-outline" },
];

function PrayerAdhanSection() {
  const { t } = useTranslation();
  const { enabled, togglePrayer } = useAdhanSettings();

  return (
    <View style={styles.card}>
      {PRAYERS.map((prayer, index) => (
        <View key={prayer.key}>
          <ToggleRow
            icon={prayer.icon}
            label={t(`prayerTimes.${prayer.key}`)}
            isOn={enabled.includes(prayer.key)}
            onToggle={() => togglePrayer(prayer.key)}
          />
          {index < PRAYERS.length - 1 && <View style={styles.divider} />}
        </View>
      ))}
    </View>
  );
}

// ─── Challenge reminders section ──────────────────────────────────────────────

function ChallengeReminderSection() {
  const { t } = useTranslation();
  const { data: settings } = useNotificationSettings();
  const { mutateAsync: updateSettings } = useUpdateNotificationSettings();
  const [override, setOverride] = useState<boolean | null>(null);
  const isOn = override ?? settings?.notification?.challenge_notification?.is_on ?? true;

  async function toggle() {
    const next = !isOn;
    setOverride(next);
    await updateSettings({ challenge_notification: { is_on: next } }).catch(() => setOverride(!next));
  }

  return (
    <View style={styles.card}>
      <ToggleRow
        icon="trophy-outline"
        label={t("notifications.challengeReminders")}
        subtitle={t("notifications.challengeRemindersSubtitle")}
        isOn={isOn}
        onToggle={toggle}
      />
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const allowed = useNotificationsAllowed();

  return (
    <>
      <Stack.Screen options={{ title: t("notifications.pageTitle") }} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BottomTabInset + Spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {allowed === false ? (
          <View style={styles.section}>
            <InfoCard
              type="warning"
              icon="notifications-off-outline"
              title={t("goalConfig.adhkarSetup.notificationsOffTitle")}
              description={t("goalConfig.adhkarSetup.notificationsOffBody")}
            />
            <ThemedButton
              label={t("setup.openSettings")}
              variant="secondary"
              onPress={() => void Linking.openSettings()}
              fullWidth
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>
            {t("notifications.dailyReminder")}
          </ThemedText>
          <DailyReminderSection />
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>
            {t("notifications.challenges")}
          </ThemedText>
          <ChallengeReminderSection />
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>
            {t("notifications.prayerAdhan")}
          </ThemedText>
          <ThemedText style={styles.sectionSubtitle}>
            {t("notifications.prayerAdhanSubtitle")}
          </ThemedText>
          <PrayerAdhanSection />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    paddingHorizontal: Spacing.xs,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.secondaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTextGroup: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  rowSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.background,
    marginLeft: Spacing.md + 32 + Spacing.md,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  timeLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
  },
  timeValueGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  timeValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  pickerWrapper: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  picker: {
    width: "100%",
    height: 160,
  },
});
