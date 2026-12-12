import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PersonAvatar } from '@/components/person-avatar';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { usePeopleSearch } from '@/hooks/use-challenges';
import { personName } from '@/lib/challenge-display';
import { encodePeople } from '@/lib/invite-people';
import type { PersonProfile } from '@/types/challenge';

const MAX_INVITEES = 20;

export default function ChallengeInviteSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  // Keyed by user id so picks survive a new search.
  const [selected, setSelected] = useState<Map<string, PersonProfile>>(new Map());

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: results = [], isFetching } = usePeopleSearch(debounced);
  const hasQuery = debounced.trim().length >= 2;

  function toggleUser(person: PersonProfile) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(person.user_id)) {
        next.delete(person.user_id);
      } else if (next.size < MAX_INVITEES) {
        next.set(person.user_id, person);
      }
      return next;
    });
  }

  function handleInvite() {
    router.push({
      pathname: '/(screens)/challenge-invite-preview',
      params: { id, people: encodePeople([...selected.values()]) },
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
              autoCorrect={false}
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

          {hasQuery && isFetching && results.length === 0 ? <ActivityIndicator color={Palette.primary} /> : null}

          {/* No results */}
          {hasQuery && !isFetching && results.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={32} color={Palette.base600} />
              <ThemedText style={styles.emptyTitle}>{t('challengeInvite.noResults')}</ThemedText>
            </View>
          )}

          {/* Results */}
          {hasQuery && results.length > 0 && (
            <View style={styles.resultList}>
              {results.map((person) => (
                <SelectOption
                  key={person.user_id}
                  label={personName(person)}
                  icon={<PersonAvatar uri={person.avatar} name={personName(person)} />}
                  selected={selected.has(person.user_id)}
                  onPress={() => toggleUser(person)}
                  multiSelect
                />
              ))}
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
    gap: Spacing.sm,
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
