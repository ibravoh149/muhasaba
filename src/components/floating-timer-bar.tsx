import { useEffect, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

const NAV_HEADER_HEIGHT = 44;
const HIDDEN_TAB_WIDTH = 42;
// How far the bar must be dragged horizontally from its default position before snapping
const SNAP_X_THRESHOLD = 120;

// Module-level so the React Compiler never sees ref access during render,
// and the bar's position persists across screen transitions.
const pan = new Animated.ValueXY();
const pulseAnim = new Animated.Value(1);

let currentPanX = 0;
let currentPanY = 0;
pan.addListener(({ x, y }) => {
  currentPanX = x;
  currentPanY = y;
});

type HiddenSide = "left" | "right";

const panResponder = PanResponder.create({
  onStartShouldSetPanResponder: () => false,
  onStartShouldSetPanResponderCapture: () => false,
  onMoveShouldSetPanResponder: (_, { dx, dy }) =>
    Math.abs(dx) > 6 || Math.abs(dy) > 6,
  onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
    Math.abs(dx) > 6 || Math.abs(dy) > 6,
  onPanResponderGrant: () => {
    pan.extractOffset();
  },
  onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
    useNativeDriver: false,
  }),
  // snapCallback is set by the component after mount
  onPanResponderRelease: () => {
    pan.flattenOffset();
    panResponder.__snapCallback?.();
  },
}) as ReturnType<typeof PanResponder.create> & {
  __snapCallback?: () => void;
};

export function FloatingTimerBar() {
  const { t } = useTranslation();
  const { timerStatus } = useTahajjudTimer();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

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

  const topBase = insets.top + NAV_HEADER_HEIGHT + Spacing.xs;

  // Wire snap callback so the module-level pan responder can call setState
  useEffect(() => {
    panResponder.__snapCallback = () => {
      if (currentPanX < -SNAP_X_THRESHOLD) {
        setHiddenSide("left");
        setIsHidden(true);
      } else if (currentPanX > SNAP_X_THRESHOLD) {
        setHiddenSide("right");
        setIsHidden(true);
      }
    };
    return () => {
      panResponder.__snapCallback = undefined;
    };
  }, []);

  // Blinking pulse when hidden and running
  useEffect(() => {
    if (isHidden && isRunning) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.15,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    pulseAnim.setValue(1);
    return undefined;
  }, [isHidden, isRunning]);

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
    pan.setValue({ x: 0, y: currentPanY });
    setIsHidden(false);
  }

  // Hidden: half-pill tab pinned to left or right edge, vertically positioned with pan.y
  if (isHidden) {
    const isLeft = hiddenSide === "left";
    return (
      <Animated.View
        style={[
          styles.hiddenTab,
          isLeft ? styles.hiddenTabLeft : styles.hiddenTabRight,
          isStopped && styles.hiddenTabStopped,
          { top: topBase, transform: [{ translateY: pan.y }] },
        ]}
        {...panResponder.panHandlers}
      >
        <Pressable style={styles.hiddenTabInner} onPress={handleExpand}>
          <Ionicons
            name={isLeft ? "chevron-forward" : "chevron-back"}
            size={14}
            color={Palette.base300}
          />
          <Animated.View
            style={[
              styles.hiddenDot,
              isRunning ? styles.dotRunning : styles.dotStopped,
              { opacity: pulseAnim },
            ]}
          />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.bar,
        isStopped && styles.barStopped,
        { top: topBase, transform: [{ translateX: pan.x }, { translateY: pan.y }] },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Main tappable area */}
      <Pressable style={styles.barContent} onPress={handleNavigate}>
        <View style={[styles.dot, isStopped ? styles.dotStopped : styles.dotRunning]} />
        <View style={styles.textBlock}>
          <ThemedText style={styles.label}>{barLabel}</ThemedText>
          {!isStopped && (
            <ThemedText style={styles.elapsed}>{formatElapsed(elapsedSeconds)}</ThemedText>
          )}
        </View>
        <ThemedText style={styles.tapHint}>{t("questionnaire.tahajjud.tapToView")}</ThemedText>
      </Pressable>

      <View style={styles.divider} />

      {/* Hide button */}
      <Pressable
        style={styles.hideBtn}
        onPress={() => {
          setHiddenSide("right");
          setIsHidden(true);
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="chevron-forward" size={16} color={Palette.base400} style={flipInRtl} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Palette.primary,
    overflow: "hidden",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 999,
  },
  barStopped: {
    borderColor: Palette.warm,
  },
  barContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: Palette.base700,
  },
  hideBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  dotRunning: {
    backgroundColor: "#4CAF50",
  },
  dotStopped: {
    backgroundColor: Palette.warm,
  },
  textBlock: {
    flex: 1,
    gap: 1,
  },
  label: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  elapsed: {
    fontFamily: Fonts.digital,
    fontSize: FontSizes.xs,
    fontVariant: ["tabular-nums"],
    color: Palette.base300,
  },
  tapHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  // Hidden tab
  hiddenTab: {
    position: "absolute",
    width: HIDDEN_TAB_WIDTH,
    backgroundColor: Palette.primaryShade1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.primary,
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 999,
  },
  hiddenTabLeft: {
    left: 0,
    borderRightWidth: 1,
    borderLeftWidth: 0,
    borderTopRightRadius: HIDDEN_TAB_WIDTH / 2,
    borderBottomRightRadius: HIDDEN_TAB_WIDTH / 2,
    shadowOffset: { width: 2, height: 2 },
  },
  hiddenTabRight: {
    right: 0,
    borderLeftWidth: 1,
    borderRightWidth: 0,
    borderTopLeftRadius: HIDDEN_TAB_WIDTH / 2,
    borderBottomLeftRadius: HIDDEN_TAB_WIDTH / 2,
    shadowOffset: { width: -2, height: 2 },
  },
  hiddenTabStopped: {
    borderColor: Palette.warm,
  },
  hiddenTabInner: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  hiddenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
