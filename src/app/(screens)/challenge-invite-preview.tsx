import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ChallengeMiniHeader } from '@/components/challenge-mini-header';
import { PersonAvatar } from '@/components/person-avatar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useInviteToChallenge } from '@/hooks/use-challenges';
import { getApiError } from '@/lib/api-error';
import { personName } from '@/lib/challenge-display';
import { decodePeople } from '@/lib/invite-people';

const MAX_MESSAGE = 280;
const STACK_SIZE = 5;

export default function ChallengeInvitePreviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, people: rawPeople } = useLocalSearchParams<{ id: string; people: string }>();
  const insets = useSafeAreaInsets();
  const invite = useInviteToChallenge();

  const [message, setMessage] = useState('');
  const people = decodePeople(rawPeople);
  const names = people.map((p) => personName(p)).join(', ');

  function handleSend() {
    invite.mutate(
      { id, userIds: people.map((p) => p.user_id), message },
      {
        onSuccess: (result) =>
          router.replace({
            pathname: '/(screens)/challenge-invite-sent',
            params: { id, invited: String(result.invited), skipped: String(result.skipped) },
          }),
      },
    );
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
        <ChallengeMiniHeader id={id} />

        {/* Avatar stack + names */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarStack}>
            {people.slice(0, STACK_SIZE).map((person, i) => (
              <View
                key={person.user_id}
                style={[styles.stackItem, { zIndex: STACK_SIZE - i, marginLeft: i === 0 ? 0 : -14 }]}
              >
                <PersonAvatar uri={person.avatar} name={personName(person)} size={44} />
              </View>
            ))}
          </View>
          <ThemedText style={styles.inviteCount}>
            {t('challengeInvite.inviteBtn', { count: people.length })}
          </ThemedText>
          <ThemedText style={styles.inviteNames} numberOfLines={2}>
            {names}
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
            maxLength={MAX_MESSAGE}
            numberOfLines={4}
            textAlignVertical="top"
          />
          <ThemedText style={styles.messageCount}>{`${message.length}/${MAX_MESSAGE}`}</ThemedText>
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        {invite.isError ? <ThemedText style={styles.errorText}>{t(getApiError(invite.error))}</ThemedText> : null}
        <ThemedButton
          label={t('challengeInvite.sendBtn')}
          onPress={handleSend}
          disabled={people.length === 0 || invite.isPending}
          loading={invite.isPending}
        />
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  stackItem: {
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Palette.background,
  },
  inviteNames: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  messageCount: {
    alignSelf: 'flex-end',
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.danger,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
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
