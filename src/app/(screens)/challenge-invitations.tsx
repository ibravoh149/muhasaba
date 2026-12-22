import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useRouter } from 'expo-router';

import { InvitationRow } from '@/components/invitation-row';
import { SkeletonList } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useInvitations } from '@/hooks/use-challenges';
import { usePullRefresh } from '@/hooks/use-pull-refresh';

export default function ChallengeInvitationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const invitations = useInvitations();
  const pull = usePullRefresh(invitations.refetch);

  return (
    <>
      <Stack.Screen options={{ title: t('challengeInvite.invitationsSection') }} />
      {invitations.isPending ? (
        <SkeletonList rowHeight={72} />
      ) : (
        <FlatList
          data={invitations.data ?? []}
          keyExtractor={(invite) => invite.id}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.lg }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl {...pull} tintColor={Palette.white} />}
          renderItem={({ item }) => (
            <InvitationRow
              invite={item}
              onPress={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: item.id } })}
            />
          )}
          ListEmptyComponent={<ThemedText style={styles.empty}>{t('challengeInvite.noInvitations')}</ThemedText>}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    flexGrow: 1,
  },
  empty: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingVertical: Spacing.xl,
  },
});
