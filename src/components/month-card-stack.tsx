import { StyleSheet, useWindowDimensions } from 'react-native';
import type { ReactNode } from 'react';
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { ActivityHeatmap } from '@/components/activity-heatmap';
import { BorderRadius, Palette, Spacing } from '@/constants/theme';

interface MonthEntry {
  year: number;
  month: number;
  data: Record<string, number>;
}

function StackCard({
  scrollY,
  top,
  height,
  children,
}: Readonly<{
  scrollY: SharedValue<number>;
  top: number;
  height: number;
  children: ReactNode;
}>) {
  // Peek cards appear at 96% scale, growing to 100% as they scroll into focus
  const scaleStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(scrollY.value, [top - height, top], [0.96, 1], Extrapolation.CLAMP) },
    ],
  }));

  return <Animated.View style={[styles.card, { top, height }, scaleStyle]}>{children}</Animated.View>;
}

export function MonthCardStack({
  months,
  onCellPress,
}: Readonly<{
  months: MonthEntry[];
  onCellPress?: (date: string) => void;
}>) {
  const { height: windowHeight } = useWindowDimensions();

  // Leave ~30% of screen for the next card to peek in from the bottom
  const cardHeight = Math.min(440, Math.max(300, windowHeight * 0.68));

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  return (
    <Animated.ScrollView
      contentContainerStyle={{ height: months.length * cardHeight }}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      {/*
       * Render oldest→newest so the newest card (i=0) is drawn last
       * and sits on top. Cards are at natural list positions — no translateY.
       * The next card peeks naturally in the lower portion of the screen
       * because cardHeight < windowHeight.
       */}
      {[...months].reverse().map((m, reversedIdx) => {
        const i = months.length - 1 - reversedIdx;
        const naturalTop = i * cardHeight;

        return (
          <StackCard
            key={`${m.year}-${m.month}`}
            scrollY={scrollY}
            top={naturalTop}
            height={cardHeight}
          >
            <ActivityHeatmap
              data={m.data}
              year={m.year}
              month={m.month}
              onMonthChange={() => {}}
              onCellPress={onCellPress}
              showNavArrows={false}
            />
          </StackCard>
        );
      })}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    overflow: 'hidden',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
});
