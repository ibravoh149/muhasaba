import { type ReactNode, useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 800;
const SLIDE_OUT = 900;

export function BottomSheet({
  visible,
  onClose,
  children,
  title,
  dragHeader,
  maxHeight,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  /** Shown under the handle; the sheet can be dragged by it as well. */
  dragHeader?: ReactNode;
  maxHeight?: number | `${number}%`;
}>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const dragY = useSharedValue(0);

  useEffect(() => {
    if (visible) dragY.set(0);
  }, [visible, dragY]);

  const dragGesture = Gesture.Pan()
    .activeOffsetY(6)
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      dragY.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        dragY.set(
          withTiming(SLIDE_OUT, { duration: 180 }, () => {
            scheduleOnRN(onClose);
          }),
        );
      } else {
        dragY.set(withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) }));
      }
    });

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Gestures inside a Modal need their own root view on Android. */}
      <GestureHandlerRootView style={styles.root}>
        {/*
         * Full-screen overlay behind the sheet. absoluteFill instead of flex:1
         * so the sheet can be positioned absolutely without layout competition.
         */}
        <Pressable style={[StyleSheet.absoluteFill, styles.overlay]} onPress={onClose} />

        {/*
         * Sheet anchored to the bottom of the Modal's full-screen root.
         * When maxHeight is provided it becomes a fixed height — this gives
         * flex:1 children (e.g. a ScrollView in AddGoalSheet) a defined
         * dimension to fill, preventing them from collapsing to 0px.
         */}
        <Animated.View
          entering={SlideInDown.duration(300).easing(Easing.out(Easing.cubic))}
          style={[styles.anchor, maxHeight !== undefined ? { height: maxHeight } : undefined]}
        >
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              maxHeight !== undefined ? styles.fill : undefined,
              { paddingBottom: insets.bottom + Spacing.md },
              dragStyle,
            ]}
          >
            <GestureDetector gesture={dragGesture}>
              {title !== undefined ? (
                <View style={styles.header}>
                  <ThemedText style={styles.headerTitle} accessibilityRole="header">
                    {title}
                  </ThemedText>
                  <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
                    <Ionicons name="close" size={20} color={Palette.white} />
                  </Pressable>
                </View>
              ) : (
                <View>
                  <View style={styles.handleArea}>
                    <View style={styles.handle} />
                  </View>
                  {dragHeader}
                </View>
              )}
            </GestureDetector>
            {children}
          </Animated.View>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  root: {
    flex: 1,
  },
  anchor: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  fill: {
    flex: 1,
  },
  sheet: {
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
  },
  handleArea: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.base600,
    alignSelf: 'center',
  },
  header: {
    paddingTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.secondaryTint,
  },
  headerTitle: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
});
