import { useEffect, useRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Trans, useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PersonAvatar } from '@/components/person-avatar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useInbox, useMarkAllRead } from '@/hooks/use-inbox';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { challengeImage, personName } from '@/lib/challenge-display';
import type { InboxItem } from '@/types/challenge';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function useTimeAgo() {
  const { t, i18n } = useTranslation();
  return (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < MINUTE) return t('inbox.justNow');
    if (diff < HOUR) return t('inbox.minutesAgo', { count: Math.floor(diff / MINUTE) });
    if (diff < DAY) return t('inbox.hoursAgo', { count: Math.floor(diff / HOUR) });
    if (diff < 7 * DAY) return t('inbox.daysAgo', { count: Math.floor(diff / DAY) });
    return new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  };
}

function messageKey(item: InboxItem) {
  switch (item.entity_type) {
    case 'REQUEST_TO_JOIN_CHALLENGE':
      return 'inbox.joinRequest';
    case 'ACCEPTED_REQUEST_TO_JOIN_CHALLENGE':
      return 'inbox.requestAccepted';
    case 'DECLINED_REQUEST_TO_JOIN_CHALLENGE':
      return 'inbox.requestDeclined';
    case 'CHALLENGE_INVITE':
      return 'inbox.invite';
    case 'CHALLENGE_UPDATED':
      return 'inbox.challengeUpdated';
    case 'CHALLENGE_ENDED':
      return item.meta?.state === 'completed' ? 'inbox.endedCompleted' : 'inbox.endedNotCompleted';
  }
}

function InboxRow({
  item,
  unread,
  onPress,
}: Readonly<{ item: InboxItem; unread: boolean; onPress: () => void }>) {
  const timeAgo = useTimeAgo();
  const name = personName(item.actor) || '—';
  const isEnded = item.entity_type === 'CHALLENGE_ENDED';

  return (
    <Pressable
      style={({ pressed }) => [styles.row, unread && styles.rowUnread, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {isEnded ? (
        <Image
          source={challengeImage(item.challenge.deed_category_key)}
          style={styles.thumb}
          contentFit="cover"
        />
      ) : (
        <PersonAvatar uri={item.actor?.avatar} name={name} size={44} />
      )}
      <View style={styles.rowText}>
        <ThemedText style={styles.message}>
          <Trans
            i18nKey={messageKey(item)}
            values={{ name, title: item.challenge.title }}
            components={{ b: <ThemedText style={styles.bold} /> }}
          />
        </ThemedText>
        <ThemedText style={styles.time}>{timeAgo(item.createdAt)}</ThemedText>
      </View>
      {unread ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

export default function InboxScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const inbox = useInbox();
  const pull = usePullRefresh(inbox.refetch);
  const markAllRead = useMarkAllRead();
  const { mutate: markAll } = markAllRead;

  // What was unread when the screen opened keeps its dot for this visit, even though
  // everything gets marked read straight away.
  const unreadOnOpen = useRef<Set<string> | null>(null);
  const items = inbox.data ?? [];

  useEffect(() => {
    if (unreadOnOpen.current || !inbox.data) return;
    unreadOnOpen.current = new Set(inbox.data.filter((n) => !n.is_read).map((n) => n.id));
    if (unreadOnOpen.current.size > 0) markAll();
  }, [inbox.data, markAll]);

  return (
    <>
      <Stack.Screen options={{ title: t('inbox.title') }} />
      {inbox.isPending ? (
        <ActivityIndicator style={styles.loading} color={Palette.primary} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
          refreshControl={
            <RefreshControl {...pull} tintColor={Palette.primary} />
          }
          onEndReached={() => {
            if (inbox.hasNextPage && !inbox.isFetchingNextPage) void inbox.fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={40} color={Palette.base400} />
              <ThemedText style={styles.emptyTitle}>{t('inbox.emptyTitle')}</ThemedText>
              <ThemedText style={styles.emptyBody}>{t('inbox.emptyBody')}</ThemedText>
            </View>
          }
          ListFooterComponent={
            inbox.isFetchingNextPage ? <ActivityIndicator color={Palette.primary} /> : undefined
          }
          renderItem={({ item }) => (
            <InboxRow
              item={item}
              unread={unreadOnOpen.current?.has(item.id) ?? !item.is_read}
              onPress={() =>
                router.push({
                  // A finished challenge you completed opens its celebration screen.
                  pathname:
                    item.entity_type === 'CHALLENGE_ENDED' && item.meta?.state === 'completed'
                      ? '/(screens)/challenge-completed'
                      : '/(screens)/challenge-detail',
                  params: { id: item.challenge.id },
                })
              }
            />
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.xl },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: Palette.primaryShade1,
  },
  rowUnread: {
    borderColor: Palette.primary,
  },
  rowPressed: {
    opacity: 0.7,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  message: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base300,
  },
  bold: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.white,
  },
  time: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade3,
  },
  separator: {
    height: Spacing.sm,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xxl,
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
});
