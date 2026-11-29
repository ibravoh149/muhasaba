import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  type ListViewToken,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ChallengeCard, type ChallengeData } from '@/components/challenge-card';
import { type ActiveChallengeItem, ChallengeListItem, type CreatedChallengeItem, CreatedChallengeListItem } from '@/components/challenge-list-item';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

type TabKey = 'discover' | 'active' | 'created';

const TABS: { key: TabKey; labelKey: string }[] = [
  { key: 'discover', labelKey: 'challenges.tabDiscover' },
  { key: 'active', labelKey: 'challenges.tabActive' },
  { key: 'created', labelKey: 'challenges.tabCreated' },
];

const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_CREATOR = {
  name: 'Sadia Haruna',
  completionRate: 82,
  challengesCreated: 16,
};

const DISCOVER_CHALLENGES: ChallengeData[] = [
  {
    id: '1',
    code: 'SALAT-356',
    image: PLACEHOLDER_IMAGE,
    title: 'Pray Salat on time',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: false,
    phase: 'upcoming',
    participants: 50,
    startsLabel: 'In 5 days',
    duration: '30 days',
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'not_joined',
  },
  {
    id: '2',
    code: 'SALAT-356',
    image: PLACEHOLDER_IMAGE,
    title: 'Pray Salat on time',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: false,
    phase: 'ongoing',
    participants: 50,
    startsLabel: '5 days ago',
    duration: '30 days',
    daysLeft: 25,
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'not_joined',
  },
  {
    id: '3',
    code: 'BROTHERS-001',
    image: PLACEHOLDER_IMAGE,
    title: 'Brothers Fajr Accountability',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: true,
    phase: 'upcoming',
    participants: 50,
    startsLabel: 'In 5 days',
    duration: '30 days',
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'not_joined',
  },
  {
    id: '4',
    code: 'BROTHERS-001',
    image: PLACEHOLDER_IMAGE,
    title: 'Brothers Fajr Accountability',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: true,
    phase: 'ongoing',
    participants: 50,
    startsLabel: '5 days ago',
    duration: '30 days',
    daysLeft: 25,
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'pending',
  },
  {
    id: '5',
    code: 'SALAT-356',
    image: PLACEHOLDER_IMAGE,
    title: 'Pray Salat on time',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: false,
    phase: 'ongoing',
    participants: 50,
    startsLabel: '5 days ago',
    duration: '30 days',
    daysLeft: 25,
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'joined',
    progress: { completed: 5, total: 30, streak: 11, rank: 3 },
  },
  {
    id: '6',
    code: 'SALAT-356',
    image: PLACEHOLDER_IMAGE,
    title: 'Pray Salat on time',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: false,
    phase: 'upcoming',
    participants: 50,
    startsLabel: 'In 5 days',
    duration: '30 days',
    goal: 'To pray Fajr on time everyday.',
    creator: MOCK_CREATOR,
    joinStatus: 'joined',
  },
];

const ACTIVE_ITEMS: ActiveChallengeItem[] = [
  { id: 'a1', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: false, createdByMe: true, currentDay: 5, totalDays: 30, progressPct: 80 },
  { id: 'a2', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: false, currentDay: 5, totalDays: 30, progressPct: 80 },
  { id: 'a3', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: false, createdByMe: true, currentDay: 5, totalDays: 30, progressPct: 80 },
  { id: 'a4', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: false, currentDay: 5, totalDays: 30, progressPct: 80 },
  { id: 'a5', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: false, currentDay: 5, totalDays: 30, progressPct: 80 },
  { id: 'c1', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: true, completedDate: 'June 5th, 2026' },
  { id: 'c2', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: true, completedDate: 'June 5th, 2026' },
  { id: 'c3', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', completed: true, completedDate: 'June 5th, 2026' },
];

const CREATED_CHALLENGES: CreatedChallengeItem[] = [
  { id: 'cr1', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'active' },
  { id: 'cr2', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'active' },
  { id: 'cr3', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'not_started' },
  { id: 'cr4', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'draft' },
  { id: 'cr5', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'active' },
  { id: 'cr6', image: PLACEHOLDER_IMAGE, title: '30-Days Fajr Consistency', participants: 50, status: 'active' },
];

// ─── Discover intro persistence ───────────────────────────────────────────────

const INTRO_SEEN_KEY = '@muhasaba/discover_intro_seen';

function useDiscoverIntroSeen() {
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(INTRO_SEEN_KEY).then((val) => setSeen(val === '1'));
  }, []);

  const markSeen = useCallback(() => {
    setSeen(true);
    AsyncStorage.setItem(INTRO_SEEN_KEY, '1');
  }, []);

  return { seen, markSeen };
}

// ─── TabBar ───────────────────────────────────────────────────────────────────

function TabBar({
  activeIndex,
  counts,
  onChange,
}: Readonly<{
  activeIndex: number;
  counts: (number | undefined)[];
  onChange: (index: number) => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.tabBarWrap}>
      <View style={styles.tabBar}>
        {TABS.map(({ key, labelKey }, i) => {
          const isActive = activeIndex === i;
          const count = counts[i];
          return (
            <Pressable
              key={key}
              style={[styles.tab, isActive && styles.tabActive]}
              onPress={() => onChange(i)}
            >
              <ThemedText style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {t(labelKey)}{count ? ` ${count}` : ''}
              </ThemedText>
              {count ? (
                <View style={styles.badge}>
                  <ThemedText style={styles.badgeText}>{count}</ThemedText>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ─── Tab pages ────────────────────────────────────────────────────────────────

function DiscoverPage({ width, bottomInset }: Readonly<{ width: number; bottomInset: number }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { seen, markSeen } = useDiscoverIntroSeen();

  // Still reading from storage — render blank to avoid flash
  if (seen === null) return <View style={{ width, flex: 1 }} />;

  // First-time intro screen
  if (!seen) {
    return (
      <View style={[{ width }, styles.discoverIntro]}>
        <View style={styles.discoverIntroCenter}>
          <Image source={require('@/assets/images/binacular.png')} style={styles.illustrationImage} contentFit="contain" />
          <ThemedText style={styles.discoverIntroTitle}>{t('challenges.discoverTitle')}</ThemedText>
          <ThemedText style={styles.discoverIntroSubtitle}>{t('challenges.discoverSubtitle')}</ThemedText>
        </View>
        <View style={[styles.discoverIntroBottom, { paddingBottom: bottomInset + Spacing.lg }]}>
          <ThemedButton label={t('challenges.exploreBtn')} onPress={markSeen} />
          <Pressable style={styles.searchLink} onPress={markSeen} hitSlop={8}>
            <Ionicons name="search-outline" size={16} color={Palette.base400} />
            <ThemedText style={styles.searchLinkText}>{t('challenges.searchChallenges')}</ThemedText>
          </Pressable>
        </View>
      </View>
    );
  }

  const filtered = query.trim()
    ? DISCOVER_CHALLENGES.filter((c) =>
        c.title.toLowerCase().includes(query.toLowerCase()) ||
        c.code?.toLowerCase().includes(query.toLowerCase()),
      )
    : DISCOVER_CHALLENGES;

  // No challenges to discover
  if (DISCOVER_CHALLENGES.length === 0) {
    return (
      <View style={[styles.emptyPage, { width }]}>
        <Image source={require('@/assets/images/binacular.png')} style={styles.illustrationImage} contentFit="contain" />
        <ThemedText style={styles.emptyTitle}>{t('challenges.noDiscoverTitle')}</ThemedText>
        <ThemedText style={styles.emptySubtitle}>{t('challenges.noDiscoverSubtitle')}</ThemedText>
      </View>
    );
  }

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.base500} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t('challenges.searchPlaceholder')}
            placeholderTextColor={Palette.base500}
          />
        </View>

        <ThemedText style={styles.sectionHeader}>{t('challenges.featuredSection')}</ThemedText>

        {filtered.map((challenge) => (
          <ChallengeCard
            key={challenge.id}
            challenge={challenge}
            onJoin={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: challenge.id } })}
            onRequestJoin={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: challenge.id } })}
            onViewChallenge={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: challenge.id } })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function ActivePage({ width, bottomInset }: Readonly<{ width: number; bottomInset: number }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const inProgress = ACTIVE_ITEMS.filter((i) => !i.completed);
  const completed = ACTIVE_ITEMS.filter((i) => i.completed);

  if (ACTIVE_ITEMS.length === 0) {
    return (
      <View style={[styles.emptyPage, { width }]}>
        <Image source={require('@/assets/images/clipboard.png')} style={styles.illustrationImage} contentFit="contain" />
        <ThemedText style={styles.emptyTitle}>{t('challenges.noActiveChallengesTitle')}</ThemedText>
        <ThemedText style={styles.emptySubtitle}>{t('challenges.noActiveChallengesSubtitle')}</ThemedText>
        <ThemedButton label={t('challenges.discoverBtn')} onPress={() => {}} style={styles.emptyBtn} />
      </View>
    );
  }

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <ThemedText style={styles.sectionHeader}>{t('challenges.allInProgressSection')}</ThemedText>
        {inProgress.map((item) => (
          <ChallengeListItem
            key={item.id}
            item={item}
            onPress={() => router.push({ pathname: '/(screens)/challenge-progress', params: { id: item.id } })}
          />
        ))}

        {completed.length > 0 && (
          <>
            <ThemedText style={[styles.sectionHeader, styles.sectionHeaderSpaced]}>
              {t('challenges.completedSection')}
            </ThemedText>
            {completed.map((item) => (
              <ChallengeListItem
                key={item.id}
                item={item}
                onPress={() => router.push({ pathname: '/(screens)/challenge-completed', params: { id: item.id } })}
              />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function CreatedPage({ width, bottomInset }: Readonly<{ width: number; bottomInset: number }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');

  const filtered = query.trim()
    ? CREATED_CHALLENGES.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
    : CREATED_CHALLENGES;

  if (CREATED_CHALLENGES.length === 0) {
    return (
      <View style={[styles.emptyPage, { width }]}>
        <Image source={require('@/assets/images/golden-cup.png')} style={styles.illustrationImage} contentFit="contain" />
        <ThemedText style={styles.emptyTitle}>{t('challenges.noCreatedTitle')}</ThemedText>
        <ThemedText style={styles.emptySubtitle}>{t('challenges.noCreatedSubtitle')}</ThemedText>
        <ThemedButton
          label={t('challenges.createChallengeBtn')}
          onPress={() => router.push('/(screens)/challenge-create')}
          style={styles.emptyBtn}
        />
      </View>
    );
  }

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + Spacing.lg + 72 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.base500} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t('challenges.searchPlaceholder')}
            placeholderTextColor={Palette.base500}
          />
        </View>
        {filtered.map((item) => (
          <CreatedChallengeListItem
            key={item.id}
            item={item}
            onPress={() =>
              item.status === 'draft'
                ? router.push('/(screens)/challenge-create')
                : router.push({ pathname: '/(screens)/challenge-detail', params: { id: item.id } })
            }
          />
        ))}
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { bottom: bottomInset + Spacing.lg }]}
        onPress={() => router.push('/(screens)/challenge-create')}
      >
        <Ionicons name="add" size={26} color={Palette.background} />
      </Pressable>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { bottom: bottomInset } = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<TabKey>>(null);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      if (viewableItems.length > 0) {
        setActiveIndex(viewableItems[0].index ?? 0);
      }
    },
    [],
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: width, offset: width * index, index }),
    [width],
  );

  function handleTabPress(index: number) {
    setActiveIndex(index);
    listRef.current?.scrollToIndex({ index, animated: true });
  }

  const activeCount = ACTIVE_ITEMS.filter((i) => !i.completed).length;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <ThemedText style={styles.title}>{t('challenges.pageTitle')}</ThemedText>
        <View style={[styles.headerSide, styles.headerSideRight]}>
          <Pressable hitSlop={8}>
            <Ionicons name="notifications-outline" size={22} color={Palette.base400} />
          </Pressable>
        </View>
      </View>

      <TabBar
        activeIndex={activeIndex}
        counts={[undefined, activeCount || undefined, undefined]}
        onChange={handleTabPress}
      />

      <View style={styles.listWrap}>
        <FlatList
          ref={listRef}
          data={TABS.map((tab) => tab.key)}
          keyExtractor={(item) => item}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          style={styles.flatList}
          contentContainerStyle={styles.flatListContent}
          getItemLayout={getItemLayout}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={VIEWABILITY_CONFIG}
          renderItem={({ item }) => {
            if (item === 'discover') return <DiscoverPage width={width} bottomInset={bottomInset} />;
            if (item === 'active') return <ActivePage width={width} bottomInset={bottomInset} />;
            return <CreatedPage width={width} bottomInset={bottomInset} />;
          }}
        />
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  headerSide: {
    flex: 1,
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },

  // ── Tab bar ──
  tabBarWrap: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    gap: Spacing.xs,
  },
  tabActive: {
    backgroundColor: Palette.background,
  },
  tabLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base500,
  },
  tabLabelActive: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
  badge: {
    backgroundColor: Palette.accent,
    borderRadius: BorderRadius.full,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxs,
    color: Palette.black,
  },

  // ── List wrapper ──
  listWrap: {
    flex: 1,
  },
  flatList: {
    flex: 1,
  },
  flatListContent: {
    flexGrow: 1,
    alignItems: 'stretch' as const,
  },

  // ── Page content ──
  pageContent: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.md,
  },

  // ── Search ──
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

  // ── Section headers ──
  sectionHeader: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    marginTop: Spacing.xs,
  },
  sectionHeaderSpaced: {
    marginTop: Spacing.md,
  },

  // ── Empty state ──
  emptyPage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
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
  emptyBtn: {
    marginTop: Spacing.xs,
  },

  illustrationImage: {
    width: 140,
    height: 140,
  },

  // ── Discover intro ──
  discoverIntro: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  discoverIntroCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  discoverIntroTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
  },
  discoverIntroSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },
  discoverIntroBottom: {
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  searchLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  searchLinkText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── FAB ──
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Palette.primaryShade3,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },

});
