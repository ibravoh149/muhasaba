import { type ReactNode, type RefObject, useState } from 'react';
import { KeyboardAvoidingView, Platform, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack } from 'expo-router';

import { HintedScrollView } from '@/components/more-below';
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
  const [footerHeight, setFooterHeight] = useState(0);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Stack.Screen options={{ title: t(`goals.${categoryKey}`) }} />
      <HintedScrollView
        scrollRef={scrollRef}
        bottomInset={footerHeight}
        style={styles.screen}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {!!heroImage && <Image source={heroImage} style={styles.heroImage} contentFit="cover" />}
        {children}
      </HintedScrollView>
      <View style={styles.footer} onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heroImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignSelf: 'center',
    marginTop: Spacing.sm,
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
