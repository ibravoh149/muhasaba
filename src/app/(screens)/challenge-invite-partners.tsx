import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { PersonAvatar } from '@/components/person-avatar';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { usePreviousPartners } from '@/hooks/use-challenges';
import { personName } from '@/lib/challenge-display';
import { encodePeople } from '@/lib/invite-people';

const MAX_INVITEES = 20;

export default function ChallengeInvitePartnersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data: partners = [], isPending } = usePreviousPartners(id);

  const [selected, setSelected] = useState<Set<string>>(new Set());

  const selectable = partners.slice(0, MAX_INVITEES);
  const allSelected = selectable.length > 0 && selected.size === selectable.length;

  function togglePartner(userId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else if (next.size < MAX_INVITEES) {
        next.add(userId);
      }
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(selectable.map((p) => p.user_id)));
  }

  function handleInvite() {
    const people = partners.filter((p) => selected.has(p.user_id));
    router.push({
      pathname: '/(screens)/challenge-invite-preview',
      params: { id, people: encodePeople(people) },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeInvite.partnersTitle') }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {isPending ? <ActivityIndicator color={Palette.primary} /> : null}

        {!isPending && partners.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText style={styles.emptyTitle}>{t('challengeInvite.noPartnersTitle')}</ThemedText>
            <ThemedText style={styles.emptyBody}>{t('challengeInvite.noPartnersBody')}</ThemedText>
            <ThemedButton
              label={t('challengeInvite.searchTitle')}
              variant="secondary"
              onPress={() => router.replace({ pathname: '/(screens)/challenge-invite-search', params: { id } })}
            />
          </View>
        ) : null}

        {partners.length > 0 ? (
          <>
            <SelectOption
              label={allSelected ? t('challengeInvite.deselectAllBtn') : t('challengeInvite.selectAllBtn')}
              selected={allSelected}
              onPress={toggleAll}
              multiSelect
            />
            <View style={styles.partnerList}>
              {partners.map((partner) => (
                <SelectOption
                  key={partner.user_id}
                  label={personName(partner)}
                  icon={<PersonAvatar uri={partner.avatar} name={personName(partner)} />}
                  selected={selected.has(partner.user_id)}
                  onPress={() => togglePartner(partner.user_id)}
                  multiSelect
                />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      {selected.size > 0 && (
        <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton label={t('challengeInvite.inviteBtn', { count: selected.size })} onPress={handleInvite} />
        </View>
      )}
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  partnerList: {
    gap: Spacing.sm,
  },
  empty: {
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
    alignItems: 'stretch',
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
});
