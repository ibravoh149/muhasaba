import { StyleSheet, View } from 'react-native';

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
  const pct = `${Math.min(100, Math.max(0, progress))}%`;
  return (
    <View style={[styles.track, { height, backgroundColor: trackColor }]}>
      <View style={[styles.fill, { width: pct, backgroundColor: fillColor }]} />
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
