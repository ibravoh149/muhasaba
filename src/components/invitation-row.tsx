import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';

import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/motion';
import { PersonAvatar } from '@/components/person-avatar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useDeclineInvite } from '@/hooks/use-challenges';
import { challengeImage, personName } from '@/lib/challenge-display';
import type { ChallengeInvitation } from '@/types/challenge';

export function InvitationRow({ invite, onPress }: Readonly<{ invite: ChallengeInvitation; onPress: () => void }>) {
  const { t } = useTranslation();
  const decline = useDeclineInvite();
  const inviter = personName(invite.invited_by);
  return (
    <PressableScale style={styles.inviteRow} onPress={onPress}>
      <PersonAvatar uri={invite.invited_by?.avatar} name={inviter} size={40} />
      <View style={styles.inviteText}>
        <ThemedText style={styles.inviteBy} numberOfLines={1}>
          {t('challengeInvite.invitedBy', { name: inviter })}
        </ThemedText>
        <ThemedText style={styles.inviteTitle} numberOfLines={1}>{invite.title}</ThemedText>
        {invite.invite_message ? (
          <ThemedText style={styles.inviteMessage} numberOfLines={2}>{`“${invite.invite_message}”`}</ThemedText>
        ) : null}
      </View>
      <Image source={challengeImage(invite.deed_category?.key)} style={styles.inviteThumb} contentFit="cover" />
      <Pressable
        hitSlop={10}
        disabled={decline.isPending}
        onPress={() => decline.mutate(invite.id)}
        accessibilityRole="button"
        accessibilityLabel={t('challengeInvite.declineInvite')}
      >
        <Ionicons name="close" size={18} color={Palette.base400} />
      </Pressable>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.primaryShade3,
    padding: Spacing.sm + 4,
  },
  inviteText: {
    flex: 1,
    gap: 2,
  },
  inviteBy: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  inviteTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  inviteMessage: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    fontStyle: 'italic',
  },
  inviteThumb: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
  },
});
