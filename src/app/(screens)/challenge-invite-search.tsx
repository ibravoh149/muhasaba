import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

interface AppUser {
  id: string;
  name: string;
  username: string;
  initials: string;
  mutualChallenges: number;
}

const MOCK_USERS: AppUser[] = [
  { id: 'u1', name: 'Abdullah Hassan', username: '@abdullahh', initials: 'AH', mutualChallenges: 3 },
  { id: 'u2', name: 'Mariam Yusuf', username: '@mariam_y', initials: 'MY', mutualChallenges: 1 },
  { id: 'u3', name: 'Omar Farouk', username: '@omar_f', initials: 'OF', mutualChallenges: 0 },
  { id: 'u4', name: 'Aisha Bello', username: '@aisha_bello', initials: 'AB', mutualChallenges: 2 },
  { id: 'u5', name: 'Hamza Ali', username: '@hamzaali', initials: 'HA', mutualChallenges: 0 },
  { id: 'u6', name: 'Safiyya Umar', username: '@safiyya_u', initials: 'SU', mutualChallenges: 4 },
  { id: 'u7', name: 'Ibrahim Musa', username: '@ibrahimm', initials: 'IM', mutualChallenges: 0 },
];

const AVATAR_COLORS = ['#335DDC', '#2D5A5A', '#DC8233', '#9B59B6', '#E74C3C', '#27AE60', '#2ED7D7'];

export default function ChallengeInviteSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const hasQuery = query.trim().length > 0;

  const results = hasQuery
    ? MOCK_USERS.filter(
        (u) =>
          u.name.toLowerCase().includes(query.toLowerCase()) ||
          u.username.toLowerCase().includes(query.toLowerCase()),
      )
    : [];

  function toggleUser(userId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  }

  function handleInvite() {
    router.push({
      pathname: '/(screens)/challenge-invite-preview',
      params: { id, partnerIds: Array.from(selected).join(','), count: String(selected.size) },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeInvite.searchTitle') }} />

      <View style={styles.root}>
        {/* Search bar */}
        <View style={[styles.searchWrap, { paddingTop: Spacing.md }]}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={Palette.base500} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t('challengeInvite.searchPlaceholder')}
              placeholderTextColor={Palette.base500}
              autoFocus
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable hitSlop={8} onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={Palette.base500} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + (selected.size > 0 ? 100 : Spacing.xl) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Empty state — before search */}
          {!hasQuery && (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="person-add-outline" size={32} color={Palette.primaryShade3} />
              </View>
              <ThemedText style={styles.emptyTitle}>{t('challengeInvite.searchEmptyTitle')}</ThemedText>
              <ThemedText style={styles.emptySubtitle}>{t('challengeInvite.searchEmptySubtitle')}</ThemedText>
            </View>
          )}

          {/* No results */}
          {hasQuery && results.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={32} color={Palette.base600} />
              <ThemedText style={styles.emptyTitle}>{t('challengeInvite.noResults')}</ThemedText>
            </View>
          )}

          {/* Results */}
          {results.length > 0 && (
            <View style={styles.resultList}>
              {results.map((user, i) => {
                const isSelected = selected.has(user.id);
                const avatarColor = AVATAR_COLORS[parseInt(user.id.replace('u', ''), 10) % AVATAR_COLORS.length];
                return (
                  <Pressable
                    key={user.id}
                    style={[
                      styles.resultRow,
                      i < results.length - 1 && styles.resultRowBorder,
                      isSelected && styles.resultRowSelected,
                    ]}
                    onPress={() => toggleUser(user.id)}
                  >
                    <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                      <ThemedText style={styles.avatarText}>{user.initials}</ThemedText>
                    </View>

                    <View style={styles.userInfo}>
                      <ThemedText style={styles.userName}>{user.name}</ThemedText>
                      <View style={styles.userMeta}>
                        <ThemedText style={styles.userHandle}>{user.username}</ThemedText>
                        {user.mutualChallenges > 0 && (
                          <>
                            <View style={styles.metaDot} />
                            <ThemedText style={styles.mutualText}>
                              {t('challengeInvite.mutualChallenges', { count: user.mutualChallenges })}
                            </ThemedText>
                          </>
                        )}
                      </View>
                    </View>

                    <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                      {isSelected && <Ionicons name="checkmark" size={13} color={Palette.background} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        {selected.size > 0 && (
          <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
            <ThemedButton
              label={t('challengeInvite.inviteBtn', { count: selected.size })}
              onPress={handleInvite}
            />
          </View>
        )}
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },

  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
    padding: 0,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },

  // ── Empty / no-results ──
  emptyState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── Results ──
  resultList: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
  },
  resultRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.base800,
  },
  resultRowSelected: {
    backgroundColor: Palette.secondaryTint,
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
  userInfo: { flex: 1, gap: 3 },
  userName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  userHandle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Palette.base600,
  },
  mutualText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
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
