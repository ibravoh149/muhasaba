import { type ReactNode, type RefObject } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack } from 'expo-router';

import { Palette, Spacing } from '@/constants/theme';

import { CATEGORY_IMAGES } from './category-images';

export function GoalConfigShell({
  categoryKey,
  footer,
  scrollRef,
  children,
}: Readonly<{
  categoryKey: string;
  footer: ReactNode;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  children: ReactNode;
}>) {
  const { t } = useTranslation();
  const heroImage = CATEGORY_IMAGES[categoryKey];

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Stack.Screen options={{ title: t(`goals.${categoryKey}`) }} />
      <ScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={styles.screenContent}
        showsVerticalScrollIndicator={false}
      >
        {!!heroImage && <Image source={heroImage} style={styles.heroImage} contentFit="contain" />}
        {children}
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heroImage: {
    width: 180,
    height: 180,
    alignSelf: 'center',
  },
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  screenContent: {
    gap: Spacing.lg,
    paddingBottom: Spacing.xl + 80,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.background,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
    gap: Spacing.xs,
  },
});
