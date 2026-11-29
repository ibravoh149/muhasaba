import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

const MOCK_TITLE = 'Brothers Fajr Accountability';
const MOCK_CODE = 'BROTHERS-001';

const AVATAR_COLORS = ['#335DDC', '#2D5A5A', '#DC8233', '#2ED7D7', '#9B59B6'];
const AVATAR_INITIALS = ['IA', 'KM', 'YO', 'FB', 'US'];

export default function ChallengeInvitePreviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, count } = useLocalSearchParams<{ id: string; count: string }>();
  const insets = useSafeAreaInsets();

  const [message, setMessage] = useState('');
  const inviteCount = parseInt(count ?? '0', 10);

  // Show up to 5 avatar stacks
  const visibleAvatars = AVATAR_INITIALS.slice(0, Math.min(inviteCount, 5));

  function handleSend() {
    router.replace({
      pathname: '/(screens)/challenge-invite-sent',
      params: { id, count },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeInvite.previewTitle') }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Mini challenge header */}
        <View style={styles.challengeHeader}>
          <Image source={PLACEHOLDER_IMAGE} style={styles.challengeThumb} contentFit="cover" />
          <View style={styles.challengeInfo}>
            <ThemedText style={styles.challengeCode}>{MOCK_CODE}</ThemedText>
            <ThemedText style={styles.challengeTitle} numberOfLines={2}>{MOCK_TITLE}</ThemedText>
          </View>
        </View>

        {/* Avatar stack + count */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarStack}>
            {visibleAvatars.map((initials, i) => (
              <View
                key={`av-${i}`}
                style={[
                  styles.avatar,
                  { backgroundColor: AVATAR_COLORS[i % AVATAR_COLORS.length], zIndex: visibleAvatars.length - i, marginLeft: i === 0 ? 0 : -14 },
                ]}
              >
                <ThemedText style={styles.avatarText}>{initials}</ThemedText>
              </View>
            ))}
          </View>
          <ThemedText style={styles.inviteCount}>
            {t('challengeInvite.inviteBtn', { count: inviteCount })}
          </ThemedText>
        </View>

        {/* Personal message */}
        <View style={styles.messageField}>
          <ThemedText style={styles.messageLabel}>{t('challengeInvite.personalMessageLabel')}</ThemedText>
          <TextInput
            style={styles.messageInput}
            value={message}
            onChangeText={setMessage}
            placeholder={t('challengeInvite.personalMessagePlaceholder')}
            placeholderTextColor={Palette.base500}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <ThemedButton label={t('challengeInvite.sendBtn')} onPress={handleSend} />
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },

  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  challengeThumb: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.lg,
  },
  challengeInfo: { flex: 1, gap: 3 },
  challengeCode: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
    letterSpacing: 0.5,
  },
  challengeTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    lineHeight: 20,
  },

  avatarSection: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarStack: {
    flexDirection: 'row',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.background,
  },
  avatarText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  inviteCount: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },

  messageField: { gap: Spacing.xs },
  messageLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  messageInput: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
    borderWidth: 1,
    borderColor: Palette.base700,
    minHeight: 110,
  },

  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
});
