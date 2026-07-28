import { useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';

import { ActivityHeatmap } from '@/components/activity-heatmap';
import { BorderRadius, Palette, Spacing } from '@/constants/theme';

interface MonthEntry {
  year: number;
  month: number;
  data: Record<string, number>;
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

  // Stable Animated.Value via useState to satisfy React Compiler
  const [scrollY] = useState(() => new Animated.Value(0));

  return (
    <Animated.ScrollView
      contentContainerStyle={{ height: months.length * cardHeight }}
      onScroll={Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true },
      )}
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

        // Peek cards appear at 96% scale, growing to 100% as they scroll into focus
        const scale = scrollY.interpolate({
          inputRange: [naturalTop - cardHeight, naturalTop],
          outputRange: [0.96, 1],
          extrapolate: 'clamp',
        });

        return (
          <Animated.View
            key={`${m.year}-${m.month}`}
            style={[
              styles.card,
              { top: naturalTop, height: cardHeight },
              { transform: [{ scale }] },
            ]}
          >
            <ActivityHeatmap
              data={m.data}
              year={m.year}
              month={m.month}
              onMonthChange={() => {}}
              onCellPress={onCellPress}
              showNavArrows={false}
            />
          </Animated.View>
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
