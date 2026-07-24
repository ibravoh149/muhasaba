import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Colors from the mock: dark teal family + white (white double-weighted)
const COLORS = ['#1A3E3E', '#2D5A5A', '#4D8A8A', '#71A4A4', '#FFFFFF', '#FFFFFF'];

// Weighted toward curls + ribbons — dominant shapes in the mock
const SHAPES = ['curl', 'curl', 'curl', 'ribbon', 'ribbon', 'chip', 'dot'] as const;
type Shape = typeof SHAPES[number];

const COUNT = 46;

// sin-based hash: avoids the arithmetic-progression clustering of a plain LCG.
// Consecutive (i, salt) pairs produce fully uncorrelated values in [0, 1).
function rng(i: number, salt: number): number {
  return Math.abs(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1;
}

type ParticleCfg = {
  x: number;
  delay: number;
  color: string;
  shape: Shape;
  size: number;
  endRotate: number;
  duration: number;
  driftX: number;
};

function ShapeView({ shape, color, size }: Readonly<{ shape: Shape; color: string; size: number }>) {
  // All dimensions declared upfront so every branch sees the same number of
  // local bindings — required for React Compiler's useMemoCache to assign a
  // consistent cache size regardless of which branch runs at runtime.
  const w = Math.round(
    size * (shape === 'ribbon' ? 2.0 : shape === 'chip' ? 1.4 : 1.0),
  );
  const h = Math.round(
    size * (shape === 'ribbon' ? 0.8 : shape === 'chip' ? 0.5 : shape === 'curl' ? 1.4 : 0.7),
  );

  if (shape === 'curl') {
    return (
      <Svg width={w} height={h} viewBox="0 0 10 14">
        <Path
          d="M1,7 C1,3 3,0 5.5,0 C8,0 10,2.5 10,5.5 C10,9 8,12.5 5.5,14 C4,14 2.5,12 2.5,9.5 C2.5,7.5 4,7 5,8 C6,9 5,10.5 3.5,10 C2.5,9.5 1.5,8.5 1,7 Z"
          fill={color}
        />
      </Svg>
    );
  }

  if (shape === 'ribbon') {
    return (
      <Svg width={w} height={h} viewBox="0 0 20 8">
        <Path
          d="M0,4 Q5,0 10,4 Q15,8 20,4"
          stroke={color}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (shape === 'chip') {
    return (
      <Svg width={w} height={h} viewBox="0 0 14 5">
        <Rect x="0" y="0" width="14" height="5" rx="1.5" fill={color} />
      </Svg>
    );
  }

  return (
    <Svg width={w} height={h} viewBox="0 0 10 10">
      <Circle cx="5" cy="5" r="4.5" fill={color} />
    </Svg>
  );
}

function Particle({ cfg, screenHeight }: Readonly<{ cfg: ParticleCfg; screenHeight: number }>) {
  const translateY = useSharedValue(-(cfg.size * 2));
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(cfg.delay, withTiming(1, { duration: 100 }));
    translateY.value = withDelay(
      cfg.delay,
      withTiming(screenHeight + 40, {
        duration: cfg.duration,
        easing: Easing.in(Easing.quad),
      }),
    );
    translateX.value = withDelay(
      cfg.delay,
      withTiming(cfg.driftX, { duration: cfg.duration }),
    );
    rotate.value = withDelay(
      cfg.delay,
      withTiming(cfg.endRotate, { duration: cfg.duration }),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.particle, { left: cfg.x }, animStyle]}>
      <ShapeView shape={cfg.shape} color={cfg.color} size={cfg.size} />
    </Animated.View>
  );
}

export function Confetti() {
  const { width, height } = useWindowDimensions();

  const particles = useMemo<ParticleCfg[]>(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        x: rng(i, 0) * width,
        delay: rng(i, 1) * 2500,
        color: COLORS[Math.floor(rng(i, 2) * COLORS.length)],
        shape: SHAPES[Math.floor(rng(i, 3) * SHAPES.length)],
        size: rng(i, 4) * 12 + 10,
        endRotate: (rng(i, 5) - 0.5) * 720,
        duration: rng(i, 6) * 1200 + 2200,
        driftX: (rng(i, 7) - 0.5) * 100,
      })),
    [width],
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((cfg, i) => (
        // index key is stable — particles are deterministic and never reorder
         
        <Particle key={i} cfg={cfg} screenHeight={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: 'absolute',
    top: 0,
  },
});
