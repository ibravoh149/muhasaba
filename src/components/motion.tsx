import { useEffect, useState } from 'react';
import {
  type DimensionValue,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { BorderRadius, Palette, Spacing } from '@/constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_IN = { duration: 90, easing: Easing.out(Easing.quad) };
const PRESS_OUT = { duration: 180, easing: Easing.out(Easing.quad) };
const EASE_OUT = Easing.out(Easing.cubic);
const STAGGER_MS = 45;
const MAX_STAGGERED = 8;

export type PressableScaleProps = PressableProps & {
  /** How far it shrinks while held. Use a value nearer 1 for large cards. */
  scaleTo?: number;
};

/** A Pressable that gently presses in while touched. Drop-in for Pressable. */
export function PressableScale({
  scaleTo = 0.97,
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const resolved = typeof style === 'function' ? style({ pressed, hovered: false }) : style;

  function handlePressIn(event: GestureResponderEvent) {
    scale.set(withTiming(scaleTo, PRESS_IN));
    setPressed(true);
    onPressIn?.(event);
  }

  function handlePressOut(event: GestureResponderEvent) {
    scale.set(withTiming(1, PRESS_OUT));
    setPressed(false);
    onPressOut?.(event);
  }

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[resolved, animatedStyle]}
    />
  );
}

/** Eases its children in from slightly below. `index` staggers items of a list. */
export function Appear({
  index = 0,
  style,
  children,
}: Readonly<{ index?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }>) {
  const delay = Math.min(index, MAX_STAGGERED) * STAGGER_MS;
  return (
    <Animated.View entering={FadeInDown.duration(320).delay(delay).easing(EASE_OUT)} style={style}>
      {children}
    </Animated.View>
  );
}

/** Fades its children in, for content that replaces a loading placeholder. */
export function FadeInView({
  style,
  children,
}: Readonly<{ style?: StyleProp<ViewStyle>; children: React.ReactNode }>) {
  return (
    <Animated.View entering={FadeIn.duration(220)} style={style}>
      {children}
    </Animated.View>
  );
}

/** A softly pulsing block shown while content loads. */
export function Skeleton({
  width = '100%',
  height,
  radius = BorderRadius.md,
  style,
}: Readonly<{ width?: DimensionValue; height: number; radius?: number; style?: StyleProp<ViewStyle> }>) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.set(withRepeat(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.skeleton, { width, height, borderRadius: radius }, animatedStyle, style]}
    />
  );
}

/** A stack of placeholder rows for a list that is still loading. */
export function SkeletonList({
  rows = 6,
  rowHeight = 64,
  style,
}: Readonly<{ rows?: number; rowHeight?: number; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[styles.list, style]}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={rowHeight} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.sm,
    padding: Spacing.lg,
  },
  skeleton: {
    backgroundColor: Palette.base700,
  },
});
