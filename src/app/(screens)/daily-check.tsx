import { useCallback, useMemo, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { Stack, useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useDailySummary } from "@/hooks/use-daily-summary";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";

type PendingGoal = {
  categoryId: string;
  categoryKey: string;
  name: string;
  description: string;
  configId: string;
};

function todayDateKey(): string {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

const SWIPE_THRESHOLD = 80;
const VELOCITY_THRESHOLD = 400;
const CARD_OFFSET = 16;

function GoalCard({
  goal,
  onLog,
}: Readonly<{ goal: PendingGoal; onLog: () => void }>) {
  const { t } = useTranslation();
  const image = CATEGORY_IMAGES[goal.categoryKey];

  return (
    <View style={styles.card}>
      <View style={styles.imageContainer}>
        {image ? (
          <Image source={image} style={styles.goalImage} resizeMode="contain" />
        ) : (
          <View style={styles.imagePlaceholder} />
        )}
      </View>
      <View style={styles.cardBody}>
        <ThemedText style={styles.goalName}>
          {t(`goals.${goal.categoryKey}`, { defaultValue: goal.name })}
        </ThemedText>
        <ThemedText style={styles.goalDescription} numberOfLines={3}>
          {goal.description}
        </ThemedText>
      </View>
      <View style={styles.cardFooter}>
        <ThemedButton label={t("dailyCheck.log")} onPress={onLog} fullWidth />
      </View>
    </View>
  );
}

export default function DailyCheckScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const today = useMemo(() => todayDateKey(), []);
  const { data: summary } = useDailySummary(today);
  const { data: configs = [] } = useUserDeedConfigs();

  const pending = useMemo(() => {
    if (!summary) return [];
    return summary.categories
      .filter((c) => c.was_expected && !c.status)
      .map((c) => {
        const config = configs.find((cfg) => cfg.category_id.id === c.category.id);
        if (!config) return null;
        return {
          categoryId: c.category.id,
          categoryKey: c.category.key,
          name: c.category.name,
          description: config.category_id.description,
          configId: config.id,
        };
      })
      .filter((g): g is PendingGoal => g !== null);
  }, [summary, configs]);

  // Swiping rotates the deck; swiping the only card left clears it. Both reset when
  // the pending list changes (e.g. after logging a goal and coming back).
  const [deck, setDeck] = useState({ source: pending, offset: 0, cleared: false });
  const current = deck.source === pending ? deck : { source: pending, offset: 0, cleared: false };
  const start = pending.length ? current.offset % pending.length : 0;
  const cards = current.cleared ? [] : [...pending.slice(start), ...pending.slice(0, start)];
  const initialized = summary !== undefined;

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  const cycleCard = useCallback(() => {
    translateX.set(0);
    translateY.set(0);
    setDeck((prev) => {
      const base = prev.source === pending ? prev : { source: pending, offset: 0, cleared: false };
      return pending.length <= 1 ? { ...base, cleared: true } : { ...base, offset: base.offset + 1 };
    });
  }, [translateX, translateY, pending]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      translateX.set(e.translationX);
      translateY.set(e.translationY * 0.15);
    })
    .onEnd((e) => {
      const shouldSwipe =
        Math.abs(e.translationX) > SWIPE_THRESHOLD ||
        Math.abs(e.velocityX) > VELOCITY_THRESHOLD;
      if (shouldSwipe) {
        const dir = e.translationX > 0 ? 1 : -1;
        translateX.set(
          withTiming(dir * 700, { duration: 250 }, () => {
            scheduleOnRN(cycleCard);
          }),
        );
      } else {
        translateX.set(withSpring(0));
        translateY.set(withSpring(0));
      }
    });

  const frontCardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value + CARD_OFFSET * 2 },
      { rotate: `${(translateX.value / 400) * 12}deg` },
    ],
  }));

  function handleLog(configId: string, categoryKey: string) {
    router.push(`/(questionnaire)/${configId}?categoryKey=${categoryKey}`);
  }

  const cardCount = cards.length;
  const allDone = initialized && cardCount === 0;
  const numVisible = Math.min(cardCount, 3);

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <Stack.Screen options={{ title: t("dailyCheck.title") }} />

      {allDone ? (
        <View style={styles.allDoneContainer}>
          <Ionicons name="checkmark-circle" size={72} color={Palette.primary} />
          <ThemedText style={styles.allDoneTitle}>{t("dailyCheck.allDone")}</ThemedText>
          <ThemedText style={styles.allDoneSubtitle}>
            {t("dailyCheck.allDoneSubtitle")}
          </ThemedText>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <ThemedText style={styles.counter}>
              {t("dailyCheck.remaining", { count: cardCount })}
            </ThemedText>
            <ThemedText style={styles.swipeHint}>{t("dailyCheck.swipeHint")}</ThemedText>
          </View>

          <View style={styles.deck}>
            {cards.slice(0, numVisible).toReversed().map((goal, reversedIdx) => {
              const depth = numVisible - 1 - reversedIdx; // 0=front
              const isFront = depth === 0;
              const offsetY = (numVisible - 1 - depth) * CARD_OFFSET;

              if (isFront) {
                return (
                  <GestureDetector key={goal.configId} gesture={panGesture}>
                    <Animated.View
                      style={[styles.cardWrapper, frontCardStyle, { zIndex: 10 }]}
                    >
                      <GoalCard
                        goal={goal}
                        onLog={() => handleLog(goal.configId, goal.categoryKey)}
                      />
                    </Animated.View>
                  </GestureDetector>
                );
              }

              return (
                <View
                  key={goal.configId}
                  style={[
                    styles.cardWrapper,
                    {
                      transform: [{ translateY: offsetY }],
                      zIndex: 10 - depth,
                    },
                  ]}
                >
                  <GoalCard goal={goal} onLog={() => {}} />
                </View>
              );
            })}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    alignItems: "center",
    gap: Spacing.xs,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  counter: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  swipeHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  deck: {
    flex: 1,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  cardWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    flex: 1,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Palette.base700,
    overflow: "hidden",
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  imageContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  goalImage: {
    width: 140,
    height: 140,
  },
  imagePlaceholder: {
    width: 140,
    height: 140,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.base700,
  },
  cardBody: {
    gap: Spacing.xs,
  },
  goalName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  goalDescription: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    lineHeight: 20,
  },
  cardFooter: {},
  allDoneContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  allDoneTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: "center",
  },
  allDoneSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
    lineHeight: 22,
  },
});
