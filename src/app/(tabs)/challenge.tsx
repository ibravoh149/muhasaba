import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type ListViewToken,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { FlatList as GestureFlatList, ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ChallengeCard, type ChallengeData } from '@/components/challenge-card';
import { type ActiveChallengeItem, ChallengeListItem, type CreatedChallengeItem, CreatedChallengeListItem } from '@/components/challenge-list-item';
import { PressableScale } from '@/components/motion';
import { PersonAvatar } from '@/components/person-avatar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, BottomTabInset, Fonts, FontSizes, LineHeights, Palette, Spacing } from '@/constants/theme';
import { useChallengeByCode, useCreatedChallenges, useDeclineInvite, useDiscoverChallenges, useInvitations, useJoinedChallenges } from '@/hooks/use-challenges';
import { useDeedCategories } from '@/hooks/use-deed-categories';
import { useUnreadCount } from '@/hooks/use-inbox';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import {
  challengeImage,
  currentDay,
  daysLeft,
  durationDays,
  formatLongDate,
  formatShortDate,
  hasEnded,
  hasStarted,
  personName,
  scheduleText,
} from '@/lib/challenge-display';
import { isChallengeGoal } from '@/lib/challenge-goals';
import { toJoinCode } from '@/lib/join-code';
import type { ChallengeByCode, ChallengeDetail, ChallengeInvitation, CreatedChallenge, DiscoverChallenge, JoinedChallenge } from '@/types/challenge';

type TabKey = 'discover' | 'active' | 'created';

const TABS: { key: TabKey; labelKey: string }[] = [
  { key: 'discover', labelKey: 'challenges.tabDiscover' },
  { key: 'active', labelKey: 'challenges.tabActive' },
  { key: 'created', labelKey: 'challenges.tabCreated' },
];

const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };

// ─── API → component mapping ──────────────────────────────────────────────────

function useChallengeMappers() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  return useMemo(() => {
    const goalText = (category: { key: string; name: string } | undefined, c: ChallengeByCode | ChallengeDetail) =>
      [
        category ? t(`goals.${category.key}`, { defaultValue: category.name }) : null,
        scheduleText(c.schedule, t, lang),
      ]
        .filter(Boolean)
        .join(' · ');

    function toCard(c: DiscoverChallenge | ChallengeByCode | ChallengeDetail): ChallengeData {
      const category = 'deed_category' in c ? c.deed_category : c.deed_category_id;
      const p = 'myProgress' in c ? c.myProgress : undefined;
      return {
        id: c.id,
        code: c.code,
        image: challengeImage(category?.key),
        title: c.title,
        description: c.description,
        isPrivate: c.isPrivate,
        phase: hasEnded(c.end_date) ? 'ended' : hasStarted(c.start_date) ? 'ongoing' : 'upcoming',
        participants: 'participantCount' in c ? c.participantCount : 0,
        startsLabel: formatShortDate(c.start_date, lang),
        duration: t('challenges.durationDays', { count: durationDays(c.start_date, c.end_date) }),
        daysLeft: daysLeft(c.end_date),
        goal: goalText(category, c),
        creator: {
          name: personName(c.created_by),
          avatarUri: c.created_by?.avatar ?? undefined,
          completionRate: Math.round((c.creatorCompletionRate ?? 0) * 100),
          challengesCreated: c.creatorChallengesCreated ?? 0,
        },
        joinStatus: c.hasJoinedChallenge ? 'joined' : c.hasPendingRequest ? 'pending' : 'not_joined',
        category: category ? { id: category.id, key: category.key } : undefined,
        progress: p
          ? { daysHit: p.days_hit, daysScheduled: p.days_scheduled, daysRequired: p.days_required }
          : undefined,
      };
    }

    function toActive(j: JoinedChallenge): ActiveChallengeItem {
      const reached = j.state === 'completed' && j.days_hit >= j.days_required;
      let subtitle: string | undefined;
      if (!hasStarted(j.start_date)) {
        subtitle = t('challenges.startsOnLabel', { date: formatShortDate(j.start_date, lang) });
      } else if (j.state === 'not_completed' || (j.state === 'completed' && !reached)) {
        subtitle = t('challenges.hitOfNeededLabel', { hit: j.days_hit, needed: j.days_required });
      }
      return {
        id: j.challenge_id,
        image: challengeImage(j.deed_category?.key),
        title: j.title,
        completed: reached,
        currentDay: currentDay(j.start_date, j.end_date),
        totalDays: durationDays(j.start_date, j.end_date),
        progressPct: Math.round((j.completion_rate ?? 0) * 100),
        daysHit: j.days_hit,
        daysScheduled: j.days_scheduled,
        daysLeft: daysLeft(j.end_date),
        completedDate: j.completed_at ? formatLongDate(j.completed_at, lang) : undefined,
        subtitle,
      };
    }

    function toCreated(c: CreatedChallenge): CreatedChallengeItem {
      const started = hasStarted(c.start_date);
      const ended = hasEnded(c.end_date);
      let status: CreatedChallengeItem['status'] = 'not_started';
      if (c.status === 'draft') status = 'draft';
      else if (ended) status = 'ended';
      else if (started) status = 'active';
      const date = formatShortDate(c.start_date, lang);
      return {
        id: c.id,
        image: challengeImage(c.deed_category?.key),
        title: c.title,
        subtitle: t('challenges.participantsCount', { count: c.participantCount }),
        meta: [
          t(started ? 'challengeDetail.startedLabel' : 'challengeDetail.startsInLabel', { label: date }),
          started && !ended ? t('challenges.daysLeft', { count: daysLeft(c.end_date) }) : null,
        ]
          .filter(Boolean)
          .join(' · '),
        code: c.code,
        status,
        requests: c.request_counts ?? 0,
      };
    }

    return { toCard, toActive, toCreated };
  }, [t, lang]);
}

// Loads the next page when the user scrolls near the bottom of a ScrollView.
function useLoadMore(list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown }) {
  return useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const nearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 300;
      if (nearBottom && list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
    },
    [list],
  );
}

function PageLoading({ width }: Readonly<{ width: number }>) {
  return (
    <View style={[styles.emptyPage, { width }]}>
      <ActivityIndicator color={Palette.primary} />
    </View>
  );
}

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
                {t(labelKey)}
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

// ─── Invitations ──────────────────────────────────────────────────────────────

function InvitationRow({ invite, onPress }: Readonly<{ invite: ChallengeInvitation; onPress: () => void }>) {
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

// ─── Tab pages ────────────────────────────────────────────────────────────────

function DiscoverPage({ width, bottomInset }: Readonly<{ width: number; bottomInset: number }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { seen, markSeen } = useDiscoverIntroSeen();
  const trimmed = query.trim();
  const [search, setSearch] = useState('');
  const [goalId, setGoalId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(trimmed), 350);
    return () => clearTimeout(timer);
  }, [trimmed]);
  const list = useDiscoverChallenges(search, goalId);
  const goals = (useDeedCategories().data ?? []).filter((c) => isChallengeGoal(c.key));
  const pull = usePullRefresh(list.refetch);
  const { data: invitations = [] } = useInvitations();
  const byCode = useChallengeByCode(toJoinCode(trimmed));
  const { toCard } = useChallengeMappers();
  const onScroll = useLoadMore(list);

  const openDetail = (id: string) => router.push({ pathname: '/(screens)/challenge-detail', params: { id } });

  // Still reading from storage — render blank to avoid flash
  if (seen === null) return <View style={{ width, flex: 1 }} />;

  // First-time intro screen, unless someone's already waiting on an invite
  if (!seen && invitations.length === 0) {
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

  if (list.isPending) return <PageLoading width={width} />;

  const all = list.data ?? [];
  // Nothing public to show, but the search (for a code) and any invites stay usable.
  const nothingToDiscover = all.length === 0 && !trimmed && !goalId;

  // A query that is a join code: show that challenge (it may be private, so it
  // won't necessarily be in the list). Anything else filters the loaded list by title.
  const results = byCode.data
    ? [toCard(byCode.data)]
    : all
        .filter((c) => !trimmed || c.title.toLowerCase().includes(trimmed.toLowerCase()))
        .map(toCard);

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + BottomTabInset + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={200}
        refreshControl={<RefreshControl {...pull} tintColor={Palette.primary} />}
      >
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.base500} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t('challenges.searchPlaceholder')}
            placeholderTextColor={Palette.base500}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        {goals.length > 0 ? (
          <ChipRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.goalChips}>
            {[{ id: null, label: t('challenges.allGoals') }, ...goals.map((g) => ({ id: g.id, label: t(`goals.${g.key}`, { defaultValue: g.name }) }))].map(
              (chip) => (
                <Pressable
                  key={chip.id ?? 'all'}
                  style={[styles.goalChip, goalId === chip.id && styles.goalChipActive]}
                  onPress={() => setGoalId(chip.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: goalId === chip.id }}
                >
                  <ThemedText style={[styles.goalChipText, goalId === chip.id && styles.goalChipTextActive]}>
                    {chip.label}
                  </ThemedText>
                </Pressable>
              ),
            )}
          </ChipRow>
        ) : null}

        {invitations.length > 0 && !trimmed ? (
          <View style={styles.section}>
            <ThemedText style={styles.sectionHeader}>{t('challengeInvite.invitationsSection')}</ThemedText>
            {invitations.map((invite) => (
              <InvitationRow key={invite.id} invite={invite} onPress={() => openDetail(invite.id)} />
            ))}
          </View>
        ) : null}

        {nothingToDiscover ? (
          <View style={styles.discoverEmpty}>
            <Image source={require('@/assets/images/binacular.png')} style={styles.illustrationImage} contentFit="contain" />
            <ThemedText style={styles.emptyTitle}>{t('challenges.noDiscoverTitle')}</ThemedText>
            <ThemedText style={styles.emptySubtitle}>{t('challenges.noDiscoverSubtitle')}</ThemedText>
          </View>
        ) : (
          <ThemedText style={styles.sectionHeader}>
            {t(search ? 'challenges.resultsSection' : 'challenges.featuredSection')}
          </ThemedText>
        )}

        {results.length === 0 && !nothingToDiscover && !byCode.isFetching ? (
          <ThemedText style={styles.noResults}>
            {t(search ? 'challenges.noSearchResults' : 'challenges.noGoalResults')}
          </ThemedText>
        ) : null}

        <View style={styles.cardList}>
        {results.map((challenge) => (
          <ChallengeCard
            key={challenge.id}
            challenge={challenge}
            onJoin={() => openDetail(challenge.id)}
            onRequestJoin={() => openDetail(challenge.id)}
            onViewChallenge={() => openDetail(challenge.id)}
          />
        ))}
        </View>

        {list.isFetchingNextPage ? <ActivityIndicator color={Palette.primary} /> : null}
      </ScrollView>
    </View>
  );
}

function ActivePage({
  width,
  bottomInset,
  onGoDiscover,
}: Readonly<{ width: number; bottomInset: number; onGoDiscover: () => void }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const list = useJoinedChallenges();
  const pull = usePullRefresh(list.refetch);
  const { toActive } = useChallengeMappers();
  const onScroll = useLoadMore(list);

  if (list.isPending) return <PageLoading width={width} />;

  const all = list.data ?? [];
  const inProgress = all.filter((j) => j.state !== 'completed' && j.state !== 'not_completed');
  const ended = all.filter((j) => j.state === 'completed' || j.state === 'not_completed');
  const reached = (j: JoinedChallenge) => j.state === 'completed' && j.days_hit >= j.days_required;
  const completed = ended.filter(reached);
  const notCompleted = ended.filter((j) => !reached(j));

  if (all.length === 0) {
    return (
      <View style={[styles.emptyPage, { width }]}>
        <Image source={require('@/assets/images/clipboard.png')} style={styles.illustrationImage} contentFit="contain" />
        <ThemedText style={styles.emptyTitle}>{t('challenges.noActiveChallengesTitle')}</ThemedText>
        <ThemedText style={styles.emptySubtitle}>{t('challenges.noActiveChallengesSubtitle')}</ThemedText>
        <ThemedButton label={t('challenges.discoverBtn')} onPress={onGoDiscover} style={styles.emptyBtn} />
      </View>
    );
  }

  const sections: { key: string; titleKey: string; items: JoinedChallenge[]; route: string }[] = [
    { key: 'progress', titleKey: 'challenges.allInProgressSection', items: inProgress, route: '/(screens)/challenge-progress' },
    { key: 'completed', titleKey: 'challenges.completedSection', items: completed, route: '/(screens)/challenge-completed' },
    { key: 'not', titleKey: 'challenges.notCompletedSection', items: notCompleted, route: '/(screens)/challenge-progress' },
  ];

  return (
    <View style={{ width, flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + BottomTabInset + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={200}
        refreshControl={<RefreshControl {...pull} tintColor={Palette.primary} />}
      >
        {sections
          .filter((section) => section.items.length > 0)
          .map((section, i) => (
            <View key={section.key} style={styles.section}>
              <ThemedText style={[styles.sectionHeader, i > 0 && styles.sectionHeaderSpaced]}>
                {t(section.titleKey)}
              </ThemedText>
              {section.items.map((j) => (
                <ChallengeListItem
                  key={j.id}
                  item={toActive(j)}
                  onPress={() => router.push({ pathname: section.route as never, params: { id: j.challenge_id } })}
                />
              ))}
            </View>
          ))}
        {list.isFetchingNextPage ? <ActivityIndicator color={Palette.primary} /> : null}
      </ScrollView>
    </View>
  );
}

function CreatedPage({ width, bottomInset }: Readonly<{ width: number; bottomInset: number }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const list = useCreatedChallenges();
  const pull = usePullRefresh(list.refetch);
  const { toCreated } = useChallengeMappers();
  const onScroll = useLoadMore(list);

  if (list.isPending) return <PageLoading width={width} />;

  const all = list.data ?? [];
  const filtered = query.trim()
    ? all.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()))
    : all;

  if (all.length === 0) {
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
        contentContainerStyle={[styles.pageContent, { paddingBottom: bottomInset + BottomTabInset + Spacing.lg + 72 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={200}
        refreshControl={<RefreshControl {...pull} tintColor={Palette.primary} />}
      >
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.base500} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t('challenges.searchCreatedPlaceholder')}
            placeholderTextColor={Palette.base500}
          />
        </View>
        {filtered.map((c) => (
          <CreatedChallengeListItem
            key={c.id}
            item={toCreated(c)}
            onPress={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: c.id } })}
          />
        ))}
        {list.isFetchingNextPage ? <ActivityIndicator color={Palette.primary} /> : null}
      </ScrollView>

      {/* FAB */}
      <PressableScale
        style={[styles.fab, { bottom: bottomInset + Spacing.lg }]}
        onPress={() => router.push('/(screens)/challenge-create')}
        accessibilityRole="button"
        accessibilityLabel={t('challenges.createChallengeBtn')}
      >
        <Ionicons name="add" size={26} color={Palette.background} />
      </PressableScale>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

// On Android a plain pager takes a sideways drag before the chip row inside it can
// scroll, so both are gesture-handler lists there. On iOS the plain ones already work,
// and the gesture-handler pager stops pull-to-refresh on the pages inside it.
const Pager = (Platform.OS === 'android' ? GestureFlatList : FlatList) as typeof FlatList;
const ChipRow = (Platform.OS === 'android' ? GestureScrollView : ScrollView) as typeof ScrollView;

export default function ChallengeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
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

  const joined = useJoinedChallenges();
  const activeCount = (joined.data ?? []).filter((j) => j.state === 'active').length;
  const unreadQuery = useUnreadCount();
  const unread = unreadQuery.data ?? 0;
  const { refetch: refetchUnread } = unreadQuery;
  useFocusEffect(
    useCallback(() => {
      void refetchUnread();
    }, [refetchUnread]),
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <ThemedText style={styles.title}>{t('challenges.pageTitle')}</ThemedText>
        <View style={[styles.headerSide, styles.headerSideRight]}>
          <Pressable
            hitSlop={8}
            onPress={() => router.push('/(screens)/inbox')}
            accessibilityRole="button"
            accessibilityLabel={
              unread ? t('inbox.bellLabelUnread', { count: unread }) : t('inbox.bellLabel')
            }
          >
            <Ionicons name="notifications-outline" size={22} color={Palette.base400} />
            {unread > 0 && (
              <View style={styles.bellBadge}>
                <ThemedText style={styles.bellBadgeText}>{unread > 9 ? '9+' : unread}</ThemedText>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <TabBar
        activeIndex={activeIndex}
        counts={[undefined, activeCount || undefined, undefined]}
        onChange={handleTabPress}
      />

      <View style={styles.listWrap}>
        <Pager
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
            if (item === 'active') return <ActivePage width={width} bottomInset={bottomInset} onGoDiscover={() => handleTabPress(0)} />;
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
  bellBadge: {
    position: 'absolute',
    top: -7,
    right: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: Palette.background,
    backgroundColor: Palette.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 10,
    lineHeight: 12,
    color: Palette.white,
    includeFontPadding: false,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },

  section: {
    gap: Spacing.md,
  },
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
  noResults: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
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
    lineHeight: 12,
    color: Palette.black,
    includeFontPadding: false,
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
  cardList: { gap: Spacing.sm + 2 },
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

  goalChips: {
    gap: Spacing.sm,
  },
  goalChip: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.primaryShade1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  goalChipActive: {
    backgroundColor: Palette.primaryShade3,
    borderColor: Palette.primaryShade3,
  },
  goalChipText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  goalChipTextActive: {
    fontFamily: Fonts.semiBold,
    color: Palette.background,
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
  discoverEmpty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: LineHeights.lg,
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
    lineHeight: LineHeights.xl,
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
