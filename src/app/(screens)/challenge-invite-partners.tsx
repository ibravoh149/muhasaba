import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

interface Partner {
  id: string;
  name: string;
  initials: string;
  lastChallenge: string;
}

const MOCK_PARTNERS: Partner[] = [
  { id: 'p1', name: 'Ibrahim A.', initials: 'IA', lastChallenge: '30-Days Fajr Consistency' },
  { id: 'p2', name: 'Khadijah M.', initials: 'KM', lastChallenge: "Qur'an Reading Marathon" },
  { id: 'p3', name: 'Yusuf O.', initials: 'YO', lastChallenge: '30-Days Fajr Consistency' },
  { id: 'p4', name: 'Fatimah B.', initials: 'FB', lastChallenge: "Qur'an Reading Marathon" },
  { id: 'p5', name: 'Umar S.', initials: 'US', lastChallenge: 'Kindness Challenge' },
  { id: 'p6', name: 'Bilal K.', initials: 'BK', lastChallenge: '30-Days Fajr Consistency' },
  { id: 'p7', name: 'Maryam D.', initials: 'MD', lastChallenge: 'Adhkar Daily Routine' },
];

const AVATAR_COLORS = [
  '#335DDC', '#2D5A5A', '#DC8233', '#2ED7D7', '#9B59B6', '#E74C3C', '#27AE60',
];

export default function ChallengeInvitePartnersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [selected, setSelected] = useState<Set<string>>(new Set());

  const allSelected = selected.size === MOCK_PARTNERS.length;

  function togglePartner(partnerId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(partnerId)) {
        next.delete(partnerId);
      } else {
        next.add(partnerId);
      }
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(MOCK_PARTNERS.map((p) => p.id)));
    }
  }

  function handleInvite() {
    const partnerIds = Array.from(selected).join(',');
    router.push({
      pathname: '/(screens)/challenge-invite-preview',
      params: { id, partnerIds, count: String(selected.size) },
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
        {/* Select all row */}
        <Pressable style={styles.selectAllRow} onPress={toggleAll} hitSlop={8}>
          <ThemedText style={styles.selectAllText}>
            {allSelected ? t('challengeInvite.deselectAllBtn') : t('challengeInvite.selectAllBtn')}
          </ThemedText>
          <View style={[styles.checkbox, allSelected && styles.checkboxChecked]}>
            {allSelected && <Ionicons name="checkmark" size={13} color={Palette.background} />}
          </View>
        </Pressable>

        {/* Partner list */}
        <View style={styles.partnerList}>
          {MOCK_PARTNERS.map((partner, i) => {
            const isSelected = selected.has(partner.id);
            const avatarColor = AVATAR_COLORS[i % AVATAR_COLORS.length];
            return (
              <Pressable
                key={partner.id}
                style={[styles.partnerRow, i < MOCK_PARTNERS.length - 1 && styles.partnerRowBorder]}
                onPress={() => togglePartner(partner.id)}
              >
                <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                  <ThemedText style={styles.avatarText}>{partner.initials}</ThemedText>
                </View>
                <View style={styles.partnerInfo}>
                  <ThemedText style={styles.partnerName}>{partner.name}</ThemedText>
                  <ThemedText style={styles.partnerMeta} numberOfLines={1}>
                    {partner.lastChallenge}
                  </ThemedText>
                </View>
                <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                  {isSelected && <Ionicons name="checkmark" size={13} color={Palette.background} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {selected.size > 0 && (
        <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton
            label={t('challengeInvite.inviteBtn', { count: selected.size })}
            onPress={handleInvite}
          />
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

  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  selectAllText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade3,
  },

  partnerList: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
  },
  partnerRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.base800,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  partnerInfo: { flex: 1, gap: 2 },
  partnerName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  partnerMeta: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Palette.primaryShade3,
    borderColor: Palette.primaryShade3,
  },

  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
});
