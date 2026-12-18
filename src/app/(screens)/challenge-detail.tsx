import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import {
  ApprovalBadge,
  CodeBadge,
  Divider,
  PrivateBadge,
  StatColumn,
  StatDivider,
  StatusPill,
} from '@/components/challenge-card';
import { ChallengeNotFound } from '@/components/challenge-not-found';
import { ProgressBar } from '@/components/progress-bar';
import { ReportSheet } from '@/components/report-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';
import { useOpenChallengeLog, useOpenGoalSetup } from '@/hooks/use-challenge-log';
import {
  useCancelJoinRequest,
  useChallenge,
  useChallengeLeaderboard,
  useDeclineInvite,
  useDeleteChallenge,
  useJoinChallenge,
  useJoinRequests,
  useLeaveChallenge,
  usePublishChallenge,
  useRespondToJoinRequest,
} from '@/hooks/use-challenges';
import { useAddDeedCategories, useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { getApiError, isNotFoundError } from '@/lib/api-error';
import {
  challengeImage,
  daysLeft,
  durationDays,
  formatShortDate,
  hasStarted,
  personName,
  scheduleText,
} from '@/lib/challenge-display';
import { hasTarget, isChallengeGoal } from '@/lib/challenge-goals';
import { flipInRtl } from '@/lib/rtl';
import { challengeShareUrl } from '@/lib/share-link';

// ─── Medal icon ───────────────────────────────────────────────────────────────

const MEDAL_COLORS = ['#F5CB10', '#99A1AF', '#DC8233'] as const;

function MedalIcon({ rank }: Readonly<{ rank: number }>) {
  return (
    <View style={[styles.medal, { backgroundColor: MEDAL_COLORS[rank - 1] ?? Palette.base500 }]}>
      <ThemedText style={styles.medalText}>{rank}</ThemedText>
    </View>
  );
}

// ─── Info boxes ───────────────────────────────────────────────────────────────

function PendingInfoBox() {
  const { t } = useTranslation();
  return (
    <View style={styles.infoBox}>
      <View style={styles.infoBoxIcon}>
        <Ionicons name="lock-closed-outline" size={18} color={Palette.warm} />
      </View>
      <View style={styles.infoBoxText}>
        <ThemedText style={styles.infoBoxTitle}>{t('challengeDetail.pendingInfoTitle')}</ThemedText>
        <ThemedText style={styles.infoBoxBody}>{t('challengeDetail.pendingInfoBody')}</ThemedText>
      </View>
    </View>
  );
}

function ApprovalInfoBox() {
  const { t } = useTranslation();
  return (
    <View style={styles.infoBox}>
      <View style={styles.infoBoxIcon}>
        <Ionicons name="lock-closed-outline" size={18} color={Palette.warm} />
      </View>
      <View style={styles.infoBoxText}>
        <ThemedText style={styles.infoBoxTitle}>{t('challengeDetail.approvalInfoTitle')}</ThemedText>
        <ThemedText style={styles.infoBoxBody}>{t('challengeDetail.approvalInfoBody')}</ThemedText>
      </View>
    </View>
  );
}

function SheetMenuItem({
  icon,
  title,
  description,
  onPress,
  danger,
}: Readonly<{ icon: string; title: string; description: string; onPress: () => void; danger?: boolean }>) {
  return (
    <Pressable style={styles.sheetMenuItem} onPress={onPress}>
      <View style={styles.sheetMenuIcon}>
        <Ionicons name={icon as never} size={20} color={danger ? Palette.danger : Palette.white} />
      </View>
      <View style={styles.sheetMenuText}>
        <ThemedText style={[styles.sheetMenuTitle, danger && styles.dangerText]}>{title}</ThemedText>
        <ThemedText style={styles.sheetMenuDesc}>{description}</ThemedText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Palette.base500} style={flipInRtl} />
    </Pressable>
  );
}

function ConfirmModal({
  visible,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
}: Readonly<{
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}>) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.confirmOverlay}>
        <View style={styles.confirmCard}>
          <ThemedText style={styles.confirmTitle}>{title}</ThemedText>
          <ThemedText style={styles.confirmBody}>{body}</ThemedText>
          <Pressable style={styles.confirmLeaveBtn} onPress={onConfirm} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={Palette.white} />
            ) : (
              <ThemedText style={styles.confirmLeaveBtnText}>{confirmLabel}</ThemedText>
            )}
          </Pressable>
          <Pressable hitSlop={12} onPress={onCancel} style={styles.confirmCancelBtn}>
            <ThemedText style={styles.confirmCancelText}>{t('common.cancel')}</ThemedText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeDetailScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [moreOptionsVisible, setMoreOptionsVisible] = useState(false);
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null);
  const [hasLeft, setHasLeft] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);

  const { data: challenge, isPending: loading, error: loadError } = useChallenge(id);
  const join = useJoinChallenge();
  const leave = useLeaveChallenge();
  const remove = useDeleteChallenge();
  const publish = usePublishChallenge();
  const cancelRequest = useCancelJoinRequest();
  const declineInvite = useDeclineInvite();
  const respond = useRespondToJoinRequest();
  const openLog = useOpenChallengeLog();
  const openSetup = useOpenGoalSetup();
  const addGoal = useAddDeedCategories();
  const { data: configs, refetch: refetchConfigs } = useUserDeedConfigs();
  // Set when Join sent you to set the goal up first; finished when you come back.
  const [joinAfterSetup, setJoinAfterSetup] = useState(false);

  const goalCategory = challenge?.deed_category_id;
  const goalConfig = configs?.find((c) => c.category_id.id === goalCategory?.id);
  // Goals the app can't set up yet join as before and let the server decide.
  const needsGoalSetup = !!goalCategory && isChallengeGoal(goalCategory.key) && !(goalConfig && hasTarget(goalConfig));

  // The server only sends request_counts to the challenge's creator.
  const isCreator = challenge?.request_counts !== undefined;
  const isJoined = !!challenge?.hasJoinedChallenge;
  const canSeeParticipants = isJoined || isCreator;
  const leaderboard = useChallengeLeaderboard(canSeeParticipants ? id : undefined);
  const requests = useJoinRequests(id, isCreator && !!challenge?.isPrivate);

  // Back from goal setup: join as soon as the refreshed goal has a target. If you backed
  // out without one, this stays pending and the button still offers setup.
  useFocusEffect(
    useCallback(() => {
      if (!joinAfterSetup || !challenge || needsGoalSetup) return;
      setJoinAfterSetup(false);
      const direct = (!challenge.isPrivate && !challenge.removed) || isCreator || !!challenge.invitedByCreator;
      join.mutate(challenge.id, {
        onSuccess: () => {
          if (direct) router.push({ pathname: '/(screens)/challenge-joined', params: { id: challenge.id } });
        },
      });
    }, [joinAfterSetup, challenge, needsGoalSetup, isCreator, join, router]),
  );

  // Cached data outlives a delete, so a 404 wins over whatever is still cached.
  if (isNotFoundError(loadError)) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <ChallengeNotFound title={t('challengeGone.title')} body={t('challengeGone.body')} />
      </>
    );
  }

  if (loading || !challenge) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <View style={styles.centered}>
          {loading ? (
            <ActivityIndicator color={Palette.primary} />
          ) : (
            <ThemedText style={styles.errorText}>{t(getApiError(loadError))}</ThemedText>
          )}
        </View>
      </>
    );
  }

  const { isPrivate, code, myProgress } = challenge;
  const category = challenge.deed_category_id;
  const image = challengeImage(category?.key);
  const isOngoing = hasStarted(challenge.start_date);
  const isEnded = !!challenge.ended;
  // Left behind when publishing failed on the create screen; only its creator sees it.
  const isDraft = challenge.status === 'draft' && isCreator;
  const phase = isEnded ? 'ended' : isOngoing ? 'ongoing' : 'upcoming';
  const isPending = !isJoined && challenge.hasPendingRequest;
  // Public, the creator, or invited by the creator: joining needs no approval.
  const canJoinDirectly = (!isPrivate && !challenge.removed) || isCreator || !!challenge.invitedByCreator;
  const hasEnded =
    isEnded ||
    myProgress?.state === 'completed' ||
    myProgress?.state === 'not_completed' ||
    daysLeft(challenge.end_date) === 0;

  const showApprovalBadge = isPending;
  const showPrivateBadge = !isPending && isPrivate && !isJoined;
  const showCodeBadge = !showApprovalBadge && !showPrivateBadge;

  const startsLabel = formatShortDate(challenge.start_date, lang);
  const goalLabel = category ? t(`goals.${category.key}`, { defaultValue: category.name }) : '';
  const schedule = scheduleText(challenge.schedule, t, lang);
  const mode = challenge.leaderboard_mode ?? 'unranked';

  const screenTitle = isPending
    ? t('challengeDetail.requestPendingTitle')
    : `${code} ${t('challengeDetail.challengeSuffix')}`;

  const subLabel = isEnded
    ? t('challengeDetail.endedLabel', { label: formatShortDate(challenge.end_date, lang) })
    : isOngoing
      ? t('challengeDetail.startedLabel', { label: startsLabel })
      : t('challengeDetail.startsInLabel', { label: startsLabel });

  const stats = [
    {
      icon: 'calendar-outline',
      label: t('challenges.startsStat'),
      value: startsLabel,
    },
    {
      icon: 'time-outline',
      label: t('challenges.durationStat'),
      value: t('challenges.durationDays', { count: durationDays(challenge.start_date, challenge.end_date) }),
    },
    ...(isOngoing && !isEnded
      ? [{ icon: 'hourglass-outline', label: t('challenges.daysLeftStat'), value: `${daysLeft(challenge.end_date)}` }]
      : []),
  ];

  const progressPct = myProgress?.days_scheduled
    ? Math.round((myProgress.days_hit / myProgress.days_scheduled) * 100)
    : 0;

  const howItWorks = [
    challenge.schedule?.frequency === 'weekly'
      ? t('challengeDetail.howLog', { goal: goalLabel, schedule })
      : t('challengeDetail.howLogDaily', { goal: goalLabel }),
    myProgress
      ? t('challengeDetail.howCompleteMine', { required: myProgress.days_required, scheduled: myProgress.days_scheduled })
      : t('challengeDetail.howComplete'),
    t(`challengeCreate.leaderboard_${mode}Desc`),
  ];

  const topEntries = leaderboard.data && leaderboard.data.mode !== 'group' ? leaderboard.data.docs.slice(0, 3) : [];
  const participantCount =
    leaderboard.data?.mode === 'group' ? leaderboard.data.summary.participant_count : leaderboard.data?.totalDocs;

  const actionError =
    join.error ?? addGoal.error ?? leave.error ?? remove.error ?? publish.error ?? respond.error ?? cancelRequest.error ?? declineInvite.error;
  const joinBusy = join.isPending || addGoal.isPending;

  function joinLabelKey(kind: 'join' | 'request') {
    if (!needsGoalSetup) return kind === 'join' ? 'challenges.joinBtn' : 'challenges.requestJoinBtn';
    const step = goalConfig ? 'setupGoal' : 'addGoal';
    return `challengeDetail.${step}${kind === 'join' ? 'Join' : 'Request'}Btn`;
  }

  function joinNow() {
    join.mutate(challenge!.id, {
      onSuccess: () => {
        if (canJoinDirectly) {
          router.push({ pathname: '/(screens)/challenge-joined', params: { id: challenge!.id } });
        }
      },
    });
  }

  async function handleJoin() {
    if (!needsGoalSetup) {
      joinNow();
      return;
    }
    if (goalConfig) {
      setJoinAfterSetup(true);
      openSetup(goalConfig);
      return;
    }
    addGoal.mutate([goalCategory!.id], {
      onSuccess: async () => {
        const { data } = await refetchConfigs();
        const added = data?.find((c) => c.category_id.id === goalCategory!.id);
        if (!added) return;
        setJoinAfterSetup(true);
        openSetup(added);
      },
    });
  }

  function handleUpdate() {
    // Falls back to the progress screen if the goal isn't tracked any more.
    if (!openLog(challenge?.deed_category_id)) {
      router.push({ pathname: '/(screens)/challenge-progress', params: { id: challenge!.id } });
    }
  }

  async function handleShare() {
    await Share.share({
      message: t('challengeJoined.shareMessage', { title: challenge!.title, code, link: challengeShareUrl(code) ?? '' }),
    });
  }

  function handleConfirm() {
    if (confirm === 'leave') {
      leave.mutate(challenge!.id, {
        onSuccess: () => {
          setConfirm(null);
          setMoreOptionsVisible(false);
          setHasLeft(true);
        },
      });
    } else if (confirm === 'delete') {
      remove.mutate(challenge!.id, {
        onSuccess: () => {
          setConfirm(null);
          setMoreOptionsVisible(false);
          router.replace('/(tabs)/challenge');
        },
        // Close the sheets so the reason shows on the screen behind them.
        onError: () => {
          setConfirm(null);
          setMoreOptionsVisible(false);
        },
      });
    }
  }

  // ── Challenge header (shared between normal and left state) ──────────────────
  const challengeHeader = (
    <>
      <View style={styles.header}>
        <Image source={image} style={styles.headerImage} />
        <View style={styles.headerInfo}>
          <View style={styles.badgeRow}>
            {showApprovalBadge && <ApprovalBadge />}
            {showPrivateBadge && <PrivateBadge />}
            {showCodeBadge && code && <CodeBadge code={code} />}
          </View>
          <ThemedText style={styles.title} numberOfLines={2}>{challenge.title}</ThemedText>
          <ThemedText style={styles.description} numberOfLines={3}>{challenge.description}</ThemedText>
        </View>
      </View>
      <View style={styles.statusRow}>
        <StatusPill phase={phase} />
        <ThemedText style={styles.subLabel}>{subLabel}</ThemedText>
      </View>
    </>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: screenTitle,
          headerRight: () => (
            <Pressable hitSlop={12} onPress={() => setMoreOptionsVisible(true)}>
              <Ionicons name="ellipsis-vertical" size={18} color={Palette.base400} />
            </Pressable>
          ),
        }}
      />

      {/* ── More Options bottom sheet ── */}
      <Modal
        visible={moreOptionsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMoreOptionsVisible(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setMoreOptionsVisible(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
            <View style={styles.sheetHeader}>
              <ThemedText style={styles.sheetTitle}>{t('challengeDetail.moreOptionsTitle')}</ThemedText>
              <Pressable hitSlop={12} onPress={() => setMoreOptionsVisible(false)}>
                <Ionicons name="close" size={20} color={Palette.base400} />
              </Pressable>
            </View>

            <View style={styles.sheetMenu}>
              {(isJoined || isCreator) && !challenge.ended && (
                <>
                  <SheetMenuItem
                    icon="people-outline"
                    title={t('challengeDetail.inviteMembers')}
                    description={t('challengeDetail.inviteMembersDesc')}
                    onPress={() => {
                      setMoreOptionsVisible(false);
                      router.push({ pathname: '/(screens)/challenge-invite', params: { id: challenge.id } });
                    }}
                  />
                  <View style={styles.sheetDivider} />
                </>
              )}
              <SheetMenuItem
                icon="share-social-outline"
                title={t('challengeDetail.shareChallenge')}
                description={t('challengeDetail.shareChallengeDesc')}
                onPress={handleShare}
              />
              {!isCreator && (
                <>
                  <View style={styles.sheetDivider} />
                  <SheetMenuItem
                    icon="flag-outline"
                    title={t('challengeDetail.reportChallenge')}
                    description={t('challengeDetail.reportChallengeDesc')}
                    onPress={() => setReportVisible(true)}
                  />
                </>
              )}
              {isCreator && !challenge.ended && (
                <>
                  <View style={styles.sheetDivider} />
                  <SheetMenuItem
                    icon="create-outline"
                    title={t('challengeDetail.challengeSettings')}
                    description={t('challengeDetail.challengeSettingsDesc')}
                    onPress={() => {
                      setMoreOptionsVisible(false);
                      router.push({ pathname: '/(screens)/challenge-create', params: { editId: challenge.id } });
                    }}
                  />
                </>
              )}
              {isCreator && !(challenge.ended && (participantCount ?? 0) > 1) && (
                <>
                  <View style={styles.sheetDivider} />
                  <SheetMenuItem
                    icon="trash-outline"
                    title={t('challengeDetail.deleteChallenge')}
                    description={t('challengeDetail.deleteChallengeDesc')}
                    onPress={() => setConfirm('delete')}
                    danger
                  />
                </>
              )}
            </View>

            {isJoined && !isCreator && !challenge.ended && (
              <Pressable style={styles.leaveBtn} onPress={() => setConfirm('leave')}>
                <ThemedText style={styles.leaveBtnText}>{t('challengeDetail.leaveChallengeBtn')}</ThemedText>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <ReportSheet
        visible={reportVisible}
        challengeId={challenge.id}
        onClose={() => {
          setReportVisible(false);
          setMoreOptionsVisible(false);
        }}
      />

      <ConfirmModal
        visible={confirm !== null}
        title={t(confirm === 'delete' ? 'challengeDetail.deleteConfirmTitle' : 'challengeDetail.leaveConfirmTitle')}
        body={t(confirm === 'delete' ? 'challengeDetail.deleteConfirmBody' : 'challengeDetail.leaveConfirmBody')}
        confirmLabel={t(confirm === 'delete' ? 'challengeDetail.deleteConfirmBtn' : 'challengeDetail.leaveConfirmBtn')}
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
        busy={leave.isPending || remove.isPending}
      />

      {/* ── Post-leave state ── */}
      {hasLeft && (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {challengeHeader}

            <View style={styles.leftCard}>
              <ThemedText style={styles.leftTitle}>{t('challengeDetail.leftTitle')}</ThemedText>
              <ThemedText style={styles.leftSubtitle}>{t('challengeDetail.leftSubtitle')}</ThemedText>
            </View>

            <View style={styles.rejoinCard}>
              <ThemedText style={styles.rejoinTitle}>{t('challengeDetail.rejoinTitle')}</ThemedText>
              <ThemedText style={styles.rejoinSubtitle}>{t('challengeDetail.rejoinSubtitle')}</ThemedText>
              <Pressable
                style={styles.viewChallengesBtn}
                onPress={() => router.replace('/(tabs)/challenge')}
              >
                <ThemedText style={styles.viewChallengesBtnText}>{t('challengeDetail.viewChallengesBtn')}</ThemedText>
              </Pressable>
            </View>

            <View style={styles.ctaSpacerBottom} />
          </ScrollView>
          <View style={styles.ctaContainer}>
            <Pressable
              style={styles.backToActiveBtn}
              onPress={() => router.replace('/(tabs)/challenge')}
            >
              <ThemedText style={styles.backToActiveBtnText}>{t('challengeDetail.backToActiveBtn')}</ThemedText>
            </Pressable>
          </View>
        </>
      )}

      {/* ── Normal detail view ── */}
      {!hasLeft && (
        <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {challengeHeader}

        {/* ── Pending info box ── */}
        {isPending && <PendingInfoBox />}

        {/* ── Stats ── */}
        <View style={styles.statsRow}>
          {stats.map((stat, i) => (
            <View key={stat.label} style={styles.statEntry}>
              {i > 0 && <StatDivider />}
              <StatColumn icon={stat.icon} label={stat.label} value={stat.value} />
            </View>
          ))}
        </View>

        {/* ── Progress (joined + ongoing) ── */}
        {isJoined && isOngoing && myProgress && (
          <>
            <Divider />
            <View style={styles.progressSection}>
              <ThemedText style={styles.sectionTitle}>{t('challenges.yourProgressLabel')}</ThemedText>
              <ThemedText style={styles.progressDays}>
                {t('challenges.daysCompletedLabel', { completed: myProgress.days_hit, total: myProgress.days_scheduled })}
              </ThemedText>
              <ProgressBar progress={progressPct} height={6} fillColor={Palette.primaryShade3} />
              <View style={styles.progressMeta}>
                <ThemedText style={styles.progressPct}>{progressPct}%</ThemedText>
                <ThemedText style={styles.streakText}>
                  {t('challengeDetail.neededToComplete', { count: myProgress.days_required })}
                </ThemedText>
              </View>
            </View>
          </>
        )}

        <Divider />

        {/* ── Challenge goal ── */}
        <View style={styles.goalSection}>
          <View style={styles.goalHeader}>
            <View style={styles.goalIcon}>
              <Ionicons name="flag-outline" size={16} color={Palette.primaryShade3} />
            </View>
            <View style={styles.goalText}>
              <ThemedText style={styles.sectionTitle}>{t('challenges.challengeGoalLabel')}</ThemedText>
              <ThemedText style={styles.goalDescription}>{`${goalLabel} · ${schedule}`}</ThemedText>
            </View>
          </View>

          <View style={styles.howItWorks}>
            <ThemedText style={styles.howItWorksLink}>{t('challengeDetail.howItWorksLink')}</ThemedText>
            {howItWorks.map((item) => (
              <View key={item} style={styles.checkItem}>
                <Ionicons name="checkmark" size={14} color={Palette.primaryShade3} style={styles.checkIcon} />
                <ThemedText style={styles.checkItemText}>{item}</ThemedText>
              </View>
            ))}
          </View>
        </View>

        {/* ── Private creator info box ── */}
        {isPrivate && isCreator && (
          <>
            <Divider />
            <View style={styles.creatorPrivateBox}>
              <View style={styles.creatorPrivateIcon}>
                <Ionicons name="lock-closed" size={16} color={Palette.white} />
              </View>
              <View style={styles.creatorPrivateText}>
                <ThemedText style={styles.creatorPrivateTitle}>{t('challengeDetail.privateCreatorInfoTitle')}</ThemedText>
                <ThemedText style={styles.creatorPrivateBody}>{t('challengeDetail.privateCreatorInfoBody')}</ThemedText>
              </View>
            </View>
          </>
        )}

        {/* ── Join requests (creator of a private challenge) ── */}
        {isCreator && isPrivate && (requests.data?.length ?? 0) > 0 && (
          <>
            <Divider />
            <ThemedText style={styles.sectionTitle}>
              {t('challengeDetail.joinRequestsHeader', { count: requests.data!.length })}
            </ThemedText>
            {requests.data!.map((person) => (
              <View key={person.user_id} style={styles.requestRow}>
                <View style={styles.requestAvatar}>
                  {person.avatar ? (
                    <Image source={{ uri: person.avatar }} style={styles.avatarImage} />
                  ) : (
                    <Ionicons name="person-outline" size={18} color={Palette.base400} />
                  )}
                </View>
                <ThemedText style={styles.requestName} numberOfLines={1}>{personName(person)}</ThemedText>
                <Pressable
                  style={styles.requestDecline}
                  disabled={respond.isPending}
                  onPress={() => respond.mutate({ challengeId: challenge.id, userId: person.user_id, accept: false })}
                >
                  <ThemedText style={styles.requestDeclineText}>{t('challengeDetail.declineBtn')}</ThemedText>
                </Pressable>
                <Pressable
                  style={styles.requestAccept}
                  disabled={respond.isPending}
                  onPress={() => respond.mutate({ challengeId: challenge.id, userId: person.user_id, accept: true })}
                >
                  <ThemedText style={styles.requestAcceptText}>{t('challengeDetail.acceptBtn')}</ThemedText>
                </Pressable>
              </View>
            ))}
          </>
        )}

        {/* ── Approval required info box (private, not joined, not pending) ── */}
        {!canJoinDirectly && !isJoined && !isPending && (
          <>
            <Divider />
            <ApprovalInfoBox />
          </>
        )}

        <Divider />

        {/* ── Creator ── */}
        <View style={styles.creatorSection}>
          <View style={styles.creatorTop}>
            <View style={styles.creatorAvatar}>
              {challenge.created_by.avatar ? (
                <Image source={{ uri: challenge.created_by.avatar }} style={styles.avatarImage} />
              ) : (
                <Ionicons name="person-outline" size={20} color={Palette.base400} />
              )}
            </View>
            <View>
              <ThemedText style={styles.createdByLabel}>{t('challenges.createdByLabel')}</ThemedText>
              <ThemedText style={styles.creatorName}>{personName(challenge.created_by)}</ThemedText>
            </View>
          </View>
          <View style={styles.creatorStats}>
            <View style={styles.creatorStat}>
              <Ionicons name="star" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.completionRateLabel', { rate: Math.round((challenge.creatorCompletionRate ?? 0) * 100) })}
              </ThemedText>
            </View>
            <View style={styles.creatorStat}>
              <Ionicons name="trophy" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.challengesCreatedLabel', { count: challenge.creatorChallengesCreated })}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* ── Participants (members and the creator only) ── */}
        {canSeeParticipants && participantCount != null && participantCount > 0 && (
          <>
            <Divider />
            <View style={styles.participantsHeader}>
              <ThemedText style={styles.sectionTitle}>
                {t('challenges.participantsCount', { count: participantCount })}
              </ThemedText>
              <Pressable
                hitSlop={8}
                onPress={() => router.push({ pathname: '/(screens)/challenge-leaderboard', params: { id: challenge.id } })}
              >
                <ThemedText style={styles.leaderboardLink}>{t('challengeDetail.viewLeaderboardLink')}</ThemedText>
              </Pressable>
            </View>
            {topEntries.length > 0 && (
              <View style={styles.participantsList}>
                {topEntries.map((entry, i) => (
                  <View key={entry.id} style={styles.participantItem}>
                    <MedalIcon rank={entry.rank ?? i + 1} />
                    <View style={styles.participantInfo}>
                      <ThemedText style={styles.participantName}>{personName(entry.user)}</ThemedText>
                      <ThemedText style={styles.participantTargets}>
                        {t('challenges.daysCompletedLabel', { completed: entry.days_hit, total: entry.days_scheduled })}
                      </ThemedText>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        <View style={styles.ctaSpacerBottom} />
      </ScrollView>

      {/* ── Fixed CTA ── */}
      <View style={styles.ctaContainer}>
        {actionError ? <ThemedText style={styles.errorText}>{t(getApiError(actionError))}</ThemedText> : null}
        {!isJoined && !isPending && needsGoalSetup && !actionError ? (
          <ThemedText style={styles.goalHint}>
            {t(goalConfig ? 'challengeDetail.setupGoalHint' : 'challengeDetail.addGoalHint', { goal: goalLabel })}
          </ThemedText>
        ) : null}
        {isJoined && isOngoing && !hasEnded && (
          <ThemedButton label={t('challengeDetail.updateTodayBtn')} onPress={handleUpdate} />
        )}
        {isJoined && (!isOngoing || hasEnded) && (
          <ThemedButton label={t('challengeDetail.goToMyChallengesBtn')} onPress={() => router.back()} variant="secondary" />
        )}
        {!isJoined && isPending && (
          <ThemedButton
            label={t('challengeDetail.cancelRequestBtn')}
            onPress={() => cancelRequest.mutate(challenge.id)}
            variant="secondary"
            disabled={cancelRequest.isPending}
          />
        )}
        {isDraft && (
          <ThemedButton
            label={t('challengeCreate.publishBtn')}
            onPress={() => publish.mutate(challenge.id)}
            loading={publish.isPending}
          />
        )}
        {!isDraft && !isJoined && !isPending && !canJoinDirectly && (
          <ThemedButton
            label={t(joinLabelKey('request'))}
            onPress={handleJoin}
            disabled={joinBusy}
            icon={<Ionicons name="person-add-outline" size={16} color={Palette.white} />}
          />
        )}
        {!isDraft && !isJoined && !isPending && canJoinDirectly && (
          <ThemedButton
            label={t(joinLabelKey('join'))}
            onPress={handleJoin}
            disabled={joinBusy}
            icon={<Ionicons name="person-add-outline" size={16} color={Palette.white} />}
          />
        )}
        {!isJoined && !isPending && challenge.invited && (
          <ThemedButton
            label={t('challengeInvite.declineInvite')}
            variant="ghost"
            disabled={declineInvite.isPending}
            onPress={() => declineInvite.mutate(challenge.id, { onSuccess: () => router.back() })}
          />
        )}
      </View>
        </>
      )}
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  goalHint: {
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.danger,
    textAlign: 'center',
  },
  dangerText: {
    color: Palette.danger,
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  requestAvatar: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  requestName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  requestDecline: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.base600,
  },
  requestDeclineText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base300,
  },
  requestAccept: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade3,
  },
  requestAcceptText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  headerImage: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.full,
  },
  headerInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    lineHeight: 20,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  subLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  // ── Info box ──
  infoBox: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: 'rgba(220, 130, 51, 0.1)',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'flex-start',
  },
  infoBoxIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(220, 130, 51, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBoxText: {
    flex: 1,
    gap: 4,
  },
  infoBoxTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.warm,
  },
  infoBoxBody: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    lineHeight: 18,
  },

  // ── Stats ──
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
  },
  statEntry: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  // ── Progress ──
  progressSection: {
    gap: Spacing.sm,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressPct: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  progressDays: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  streakText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── Goal ──
  goalSection: {
    gap: Spacing.md,
  },
  goalHeader: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  goalIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalText: {
    flex: 1,
    gap: 2,
  },
  goalDescription: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  howItWorks: {
    gap: Spacing.sm,
  },
  howItWorksLink: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.warm,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  checkIcon: {
    marginTop: 3,
  },
  checkItemText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── Creator ──
  creatorSection: {
    gap: Spacing.sm,
  },
  creatorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  creatorAvatar: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 44,
    height: 44,
  },
  createdByLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  creatorName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  creatorStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  creatorStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  creatorStatText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  // ── Participants ──
  participantsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leaderboardLink: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  participantsList: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  participantItem: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  medal: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.black,
  },
  participantInfo: {
    alignItems: 'center',
    gap: 2,
  },
  participantName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  participantTargets: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  // ── Misc ──
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.background,
  },
  ctaSpacerBottom: {
    height: Spacing.xl,
  },

  // ── Bottom sheet (More Options) ──
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  sheetMenu: {
    backgroundColor: Palette.base800,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  sheetMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  sheetMenuIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.base700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetMenuText: {
    flex: 1,
    gap: 2,
  },
  sheetMenuTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  sheetMenuDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  sheetDivider: {
    height: 1,
    backgroundColor: Palette.base700,
    marginHorizontal: Spacing.md,
  },
  leaveBtn: {
    backgroundColor: 'rgba(220, 50, 50, 0.12)',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  leaveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: '#EF4444',
  },

  // ── Leave confirmation modal ──
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  confirmCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'center',
  },
  confirmTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  confirmBody: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },
  confirmLeaveBtn: {
    width: '100%',
    backgroundColor: 'rgba(220, 50, 50, 0.15)',
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  confirmLeaveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: '#EF4444',
  },
  confirmCancelBtn: {
    paddingVertical: Spacing.xs,
  },
  confirmCancelText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── Post-leave state ──
  leftCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  leftTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
  },
  leftSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  rejoinCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'center',
  },
  rejoinTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  rejoinSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },
  viewChallengesBtn: {
    width: '100%',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.base600,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  viewChallengesBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  backToActiveBtn: {
    backgroundColor: Palette.primaryShade3,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
  },
  backToActiveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.background,
  },

  // ── Creator private info box ──
  creatorPrivateBox: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: 'rgba(51, 93, 220, 0.12)',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(51, 93, 220, 0.3)',
  },
  creatorPrivateIcon: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creatorPrivateText: {
    flex: 1,
    gap: 4,
  },
  creatorPrivateTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  creatorPrivateBody: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base300,
    lineHeight: 18,
  },
});
