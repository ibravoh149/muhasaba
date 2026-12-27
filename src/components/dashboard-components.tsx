import { useCallback, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { RangeSheet } from "@/components/memorization/surah-sheets";
import { PressableScale } from "@/components/motion";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useCalendarPreference } from "@/hooks/use-calendar-preference";
import { useUnreadCount } from "@/hooks/use-inbox";
import {
  formatCountdown,
  type PrayerKey,
  usePrayerTimes,
} from "@/hooks/use-prayer-times";
import i18n from "@/i18n";
import { toHijri } from "@/lib/hijri";
import { flipInRtl } from "@/lib/rtl";

import { ThemedText } from "./themed-text";

export const PRAYER_NAMES: Record<PrayerKey, string> = {
  fajr: "prayerTimes.fajr",
  dhuhr: "prayerTimes.dhuhr",
  asr: "prayerTimes.asr",
  maghrib: "prayerTimes.maghrib",
  isha: "prayerTimes.isha",
};

export function NextPrayerCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { next: nextPrayer, isLoading, hasLocation } = usePrayerTimes();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { width } = useWindowDimensions();
  const cardWidth = width - Spacing.lg * 2;
  const cardHeight = Math.min(Math.round(cardWidth * 0.238), 120);
  const mosqueGapWidth = Math.min(Math.round(cardWidth * 0.255), 160);

  useFocusEffect(
    useCallback(() => {
      setNowMs(Date.now());
      const id = setInterval(() => setNowMs(Date.now()), 1000);
      return () => clearInterval(id);
    }, []),
  );

  const calendarType = useCalendarPreference();
  // The date belongs to the prayer shown: after Isha that is tomorrow's Fajr.
  const prayerDay = new Date(nextPrayer?.timeMs ?? nowMs);
  const hijri = toHijri(prayerDay);

  function prayerNameLabel(): string {
    if (isLoading || nextPrayer === null) return "—";
    return t(PRAYER_NAMES[nextPrayer.key] as never);
  }

  function countdownLabel(): string {
    if (!nextPrayer) return "—";
    const result = formatCountdown(nextPrayer.timeMs, nowMs);
    if (result === "passed") return t("prayerTimes.passed");
    if (result.unit === "mins")
      return t("prayerTimes.inMins", { count: result.count });
    if (result.unit === "hrs")
      return result.mins > 0
        ? t("prayerTimes.inHrsMins", { hrs: result.hrs, mins: result.mins })
        : t("prayerTimes.inHrs", { count: result.hrs });
    return t("prayerTimes.inDays", { count: result.count });
  }

  return (
    <PressableScale
      style={[styles.prayerCard, { height: cardHeight }]}
      onPress={() => router.push("/(screens)/prayer-times")}
    >
      <Image
        source={require("@/assets/images/next-prayer-background.png")}
        contentFit="cover"
        contentPosition="left"
        style={styles.cardBackground}
      />
      <View style={[styles.mosqueGap, { width: mosqueGapWidth }]} />

      <View style={styles.prayerCenter}>
        <ThemedText style={styles.prayerLabel}>
          {t("dashboard.nextPrayer")}
        </ThemedText>
        {!isLoading && !hasLocation ? (
          <ThemedText style={styles.prayerNoLocation} numberOfLines={2}>
            {t("dashboard.setLocationForPrayers")}
          </ThemedText>
        ) : (
          <>
            <ThemedText style={styles.prayerName}>{prayerNameLabel()}</ThemedText>
            <View style={styles.prayerBadge}>
              <ThemedText style={styles.prayerBadgeText}>
                {isLoading ? "..." : countdownLabel()}
              </ThemedText>
            </View>
          </>
        )}
      </View>

      <View style={styles.prayerRight}>
        <ThemedText style={styles.islamicDate}>
          {calendarType === 'hijri'
            ? `${hijri.day} ${t(`calendar.hijriMonths.${hijri.month}`)}`
            : new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" }).format(prayerDay)}
        </ThemedText>
        <Ionicons
          name="chevron-forward"
          size={14}
          color={Palette.white}
          style={flipInRtl}
        />
      </View>
    </PressableScale>
  );
}

function QuickTile({ icon, label, onPress }: Readonly<{ icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }>) {
  return (
    <PressableScale
      style={({ pressed }) => [styles.quickTile, pressed && styles.quickTilePressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={24} color={Palette.white} />
      <ThemedText style={styles.quickTileLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

export function QuickLinks() {
  const { t } = useTranslation();
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  return (
    <View style={styles.quickRow}>
      <QuickTile icon="book-outline" label={t("dashboard.quran")} onPress={() => router.push("/(screens)/quran")} />
      <QuickTile icon="library-outline" label={t("dashboard.library")} onPress={() => router.push("/(screens)/library")} />
      <QuickTile icon="headset-outline" label={t("dashboard.memorize")} onPress={() => setPicking(true)} />
      <QuickTile icon="stats-chart-outline" label={t("dashboard.history")} onPress={() => router.push("/(screens)/stats")} />
      <RangeSheet
        visible={picking}
        title={t("memorization.practice.pick")}
        addLabel={t("memorization.practice.start")}
        onAdd={(range) =>
          router.push({
            pathname: "/(screens)/memorize-practice",
            params: { surah: String(range.surah), from: String(range.from), to: String(range.to) },
          })
        }
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

export function DashboardHeader({ onInfoPress }: Readonly<{ onInfoPress?: () => void }> = {}) {
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const unreadQuery = useUnreadCount();
  const unread = unreadQuery.data ?? 0;
  const { refetch: refetchUnread } = unreadQuery;
  useFocusEffect(
    useCallback(() => {
      refetchUnread();
    }, [refetchUnread]),
  );
  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();
  const [avatarError, setAvatarError] = useState(false);

  const showAvatar = !!user?.avatar && !avatarError;

  return (
    <View style={styles.header}>
      <View style={styles.headerIcons}>
        <Pressable hitSlop={8} onPress={onInfoPress}>
          <Ionicons
            name="information-circle-outline"
            size={24}
            color={Palette.white}
          />
        </Pressable>
        <Pressable
          hitSlop={8}
          onPress={() => router.push("/(screens)/calendar")}
        >
          <Ionicons name="calendar-outline" size={24} color={Palette.white} />
        </Pressable>
        <Pressable
          hitSlop={8}
          onPress={() => router.push("/(screens)/inbox")}
          accessibilityRole="button"
          accessibilityLabel={
            unread
              ? t("inbox.bellLabelUnread", { count: unread })
              : t("inbox.bellLabel")
          }
        >
          <Ionicons
            name="notifications-outline"
            size={24}
            color={Palette.white}
          />
          {unread > 0 && (
            <View style={styles.bellBadge}>
              <ThemedText style={styles.bellBadgeText}>
                {unread > 9 ? "9+" : unread}
              </ThemedText>
            </View>
          )}
        </Pressable>
      </View>
      <Pressable
        style={styles.avatar}
        hitSlop={8}
        onPress={() => router.push("/(tabs)/settings")}
        accessibilityRole="button"
        accessibilityLabel={t("dashboard.openProfile")}
      >
        {showAvatar ? (
          <Image
            source={{ uri: user!.avatar! }}
            style={styles.avatarImage}
            contentFit="cover"
            onError={() => setAvatarError(true)}
          />
        ) : (
          <ThemedText style={styles.avatarInitials}>{initials}</ThemedText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bellBadge: {
    position: "absolute",
    top: -7,
    right: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Palette.background,
    backgroundColor: Palette.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  bellBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 10,
    lineHeight: 12,
    color: Palette.white,
  },
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  headerIcons: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  avatarInitials: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },

  // Prayer card
  quickRow: { flexDirection: "row", gap: Spacing.sm },
  quickTile: {
    flex: 1,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs + 2,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.xs,
  },
  quickTilePressed: { opacity: 0.7 },
  quickTileLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.white,
    textAlign: "center",
  },
  prayerCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    flexDirection: "row",
    alignItems: "stretch",
    overflow: "hidden",
  },
  mosqueGap: {},
  cardBackground: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  prayerCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  prayerLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  prayerNoLocation: {
    fontSize: FontSizes.sm,
    color: Palette.white,
    textAlign: "center",
    alignSelf: "stretch",
  },
  prayerName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  prayerBadge: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    alignSelf: "center",
  },
  prayerBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  prayerRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  islamicDate: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.white,
    lineHeight: LineHeights.xs,
    textAlign: "right",
    width: 68,
  },
});
