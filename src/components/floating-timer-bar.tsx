import { useEffect, useState } from "react";
import { I18nManager, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { usePathname, useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { ThemedText } from "@/components/themed-text";
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from "@/constants/theme";
import { useTahajjudTimer } from "@/context/tahajjud-timer-context";
import { useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { flipInRtl } from "@/lib/rtl";

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (h > 0) return `${String(h).padStart(2, "0")}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}

// Clear of the bottom tabs, and of nothing important on screens without them.
const TAB_BAR_HEIGHT = 56;
const HIDDEN_TAB_WIDTH = 36;
// Dropped with its edge this close to a side of the screen, the pill tucks itself away there.
const EDGE_SNAP = 20;
const PILL_HEIGHT = 52;
const READER_BAR_LIFT = 80;
const DRAG_SLOP = 6;

type HiddenSide = "left" | "right";

export function FloatingTimerBar() {
  const { t } = useTranslation();
  const { timerStatus } = useTahajjudTimer();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const startedAt = timerStatus.status === "running" ? timerStatus.startedAt : null;
  const elapsedSeconds = useElapsedSeconds(startedAt);

  const isOnQuestionnaire =
    pathname.includes("questionnaire") || pathname.includes("tahajjud");
  const isVisible =
    !isOnQuestionnaire &&
    (timerStatus.status === "running" || timerStatus.status === "stopped");

  const isStopped = timerStatus.status === "stopped";
  const isRunning = timerStatus.status === "running";

  const [isHidden, setIsHidden] = useState(false);
  const [hiddenSide, setHiddenSide] = useState<HiddenSide>("right");

  const overReader = pathname.includes("library-reader");
  const bottomBase = insets.bottom + TAB_BAR_HEIGHT + Spacing.md + (overReader ? READER_BAR_LIFT : 0);

  // The bar is mounted once in the root layout, so its position survives screen changes.
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const pulse = useSharedValue(1);

  function hideTo(side: HiddenSide) {
    setHiddenSide(side);
    setIsHidden(true);
  }

  // The tab's left/right styles are mirrored in a right-to-left layout, a drag is not.
  function hideToEdge(edge: HiddenSide) {
    const mirrored: HiddenSide = edge === "left" ? "right" : "left";
    hideTo(I18nManager.isRTL ? mirrored : edge);
  }

  // The pill can go as high as the status bar and as low as just above the home indicator.
  const highest = -(screenHeight - bottomBase - PILL_HEIGHT - insets.top - Spacing.sm);
  const lowest = bottomBase - insets.bottom - Spacing.sm;

  // A drag starts as soon as the finger moves; a press that stays put is still a tap.
  const dragGesture = Gesture.Pan()
    .manualActivation(true)
    .onTouchesDown((e) => {
      const touch = e.allTouches[0];
      if (!touch) return;
      downX.set(touch.absoluteX);
      downY.set(touch.absoluteY);
    })
    .onTouchesMove((e, state) => {
      const touch = e.allTouches[0];
      if (!touch) return;
      const moved = Math.hypot(touch.absoluteX - downX.get(), touch.absoluteY - downY.get());
      if (moved >= DRAG_SLOP) state.activate();
    })
    .onStart(() => {
      startX.set(panX.get());
      startY.set(panY.get());
    })
    .onUpdate((e) => {
      panX.set(startX.get() + e.translationX);
      panY.set(Math.min(lowest, Math.max(highest, startY.get() + e.translationY)));
    })
    .onEnd(() => {
      const room = (screenWidth - pillWidth.get()) / 2 - EDGE_SNAP;
      if (pillWidth.get() === 0) return;
      if (panX.get() < -room) scheduleOnRN(hideToEdge, "left");
      else if (panX.get() > room) scheduleOnRN(hideToEdge, "right");
    });

  // Blinking pulse when hidden and running
  useEffect(() => {
    if (isHidden && isRunning) {
      pulse.set(withRepeat(withTiming(0.15, { duration: 700 }), -1, true));
    } else {
      pulse.set(1);
    }
    return () => cancelAnimation(pulse);
  }, [isHidden, isRunning, pulse]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: panX.value }, { translateY: panY.value }],
  }));
  const tabStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: panY.value }],
  }));
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!isVisible) return null;

  const stoppedByFajr = isStopped && timerStatus.stoppedByFajr;
  const configId = timerStatus.configId;
  const categoryId = timerStatus.categoryId;

  let barLabel: string;
  if (stoppedByFajr) {
    barLabel = t("questionnaire.tahajjud.timerEndedAtFajr");
  } else if (isStopped) {
    barLabel = t("questionnaire.tahajjud.timerReadyToLog");
  } else {
    barLabel = t("questionnaire.tahajjud.timerRunning");
  }

  function handleNavigate() {
    router.push(
      `/(questionnaire)/tahajjud-live?configId=${configId}&categoryId=${categoryId}`,
    );
  }

  function handleExpand() {
    // Reset pan so bar snaps back to its default centered position
    panX.set(0);
    setIsHidden(false);
  }

  const tint = isStopped ? styles.tintStopped : styles.tintRunning;

  // Tucked away: a small moon tab on the edge, at the height the pill was left at.
  if (isHidden) {
    const isLeft = hiddenSide === "left";
    return (
      <GestureDetector gesture={dragGesture}>
        <Animated.View
          style={[
            styles.hiddenTab,
            isLeft ? styles.hiddenTabLeft : styles.hiddenTabRight,
            tint,
            { bottom: bottomBase },
            tabStyle,
          ]}
        >
          <Pressable
            style={styles.hiddenTabInner}
            onPress={handleExpand}
            accessibilityRole="button"
            accessibilityLabel={barLabel}
          >
            <Animated.View style={pulseStyle}>
              <Ionicons name="moon" size={18} color={Palette.background} />
            </Animated.View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    );
  }

  return (
    <View style={[styles.row, { bottom: bottomBase }]} pointerEvents="box-none">
      <GestureDetector gesture={dragGesture}>
        <Animated.View
          style={[styles.pill, isStopped && styles.pillStopped, barStyle]}
          onLayout={(e) => pillWidth.set(e.nativeEvent.layout.width)}
        >
          <Pressable
            style={styles.pillContent}
            onPress={handleNavigate}
            accessibilityRole="button"
            accessibilityLabel={isStopped ? barLabel : `${barLabel}, ${formatElapsed(elapsedSeconds)}`}
            accessibilityHint={t("questionnaire.tahajjud.tapToView")}
          >
            <View style={[styles.moon, tint]}>
              <Ionicons name="moon" size={18} color={Palette.background} />
            </View>
            <View>
              {isStopped ? (
                <ThemedText style={styles.stoppedLabel}>{barLabel}</ThemedText>
              ) : (
                <ThemedText style={styles.elapsed}>{formatElapsed(elapsedSeconds)}</ThemedText>
              )}
              <ThemedText style={styles.label}>
                {isStopped ? t("questionnaire.tahajjud.tapToView") : barLabel}
              </ThemedText>
            </View>
          </Pressable>
          <Pressable
            style={styles.tuck}
            onPress={() => {
              setHiddenSide("right");
              setIsHidden(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("questionnaire.tahajjud.hideTimer")}
          >
            <Ionicons name="chevron-forward" size={16} color={Palette.base400} style={flipInRtl} />
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 999,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: 7,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(63,163,158,0.35)",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  pillStopped: {
    borderColor: Palette.warm,
  },
  pillContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  moon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  tintRunning: {
    backgroundColor: Palette.primaryShade3,
  },
  tintStopped: {
    backgroundColor: Palette.warm,
  },
  elapsed: {
    fontFamily: Fonts.digital,
    fontSize: FontSizes.lg,
    lineHeight: FontSizes.lg * 1.15,
    fontVariant: ["tabular-nums"],
    color: Palette.white,
  },
  stoppedLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  label: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  tuck: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Palette.background,
  },
  hiddenTab: {
    position: "absolute",
    width: HIDDEN_TAB_WIDTH,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 8,
    zIndex: 999,
  },
  hiddenTabLeft: {
    left: 0,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    shadowOffset: { width: 2, height: 4 },
  },
  hiddenTabRight: {
    right: 0,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    shadowOffset: { width: -2, height: 4 },
  },
  hiddenTabInner: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
  },
});
