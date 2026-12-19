import { Modal, Pressable, StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

export function BottomSheet({
  visible,
  onClose,
  children,
  title,
  maxHeight,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  maxHeight?: number | `${number}%`;
}>) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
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
        style={[
          styles.sheet,
          maxHeight !== undefined ? { height: maxHeight } : undefined,
          { paddingBottom: insets.bottom + Spacing.md },
        ]}
      >
        {title !== undefined ? (
          <View style={styles.header}>
            <ThemedText style={styles.headerTitle}>{title}</ThemedText>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={Palette.white} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.handle} />
        )}
        {children}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingTop: Spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.base600,
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.secondaryTint,
  },
  headerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
});
