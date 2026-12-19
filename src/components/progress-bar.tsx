import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BorderRadius, Palette } from '@/constants/theme';

export function ProgressBar({
  progress,
  height = 4,
  trackColor = Palette.base700,
  fillColor = Palette.primary,
}: Readonly<{
  progress: number;
  height?: number;
  trackColor?: string;
  fillColor?: string;
}>) {
  const target = Math.min(100, Math.max(0, progress));
  const pct = useSharedValue(0);

  useEffect(() => {
    pct.set(withTiming(target, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [pct, target]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${pct.get()}%` }));

  return (
    <View style={[styles.track, { height, backgroundColor: trackColor }]}>
      <Animated.View style={[styles.fill, { backgroundColor: fillColor }, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
});
