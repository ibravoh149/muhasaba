import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ApprovalBadge, PrivateBadge } from '@/components/challenge-card';
import { ChallengeNotFound } from '@/components/challenge-not-found';
import { Skeleton } from '@/components/motion';
import { PersonAvatar } from '@/components/person-avatar';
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
  useSentInvites,
} from '@/hooks/use-challenges';
import { useAddDeedCategories, useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { getApiError, isNotFoundError } from '@/lib/api-error';
import {
  challengeImage,
  currentDay,
  daysLeft,
  durationDays,
  formatShortDate,
  hasStarted,
  personName,
  scheduleText,
} from '@/lib/challenge-display';
import { isChallengeGoal,isGoalSetUp } from '@/lib/challenge-goals';
import { flipInRtl } from '@/lib/rtl';
import { challengeShareUrl } from '@/lib/share-link';

// ─── Info boxes ───────────────────────────────────────────────────────────────

const SENT_INVITES_SHOWN = 3;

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

function ApprovalInfoBox({ isPrivate }: Readonly<{ isPrivate: boolean }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.infoBox}>
      <View style={styles.infoBoxIcon}>
        <Ionicons name={isPrivate ? 'lock-closed-outline' : 'person-add-outline'} size={18} color={Palette.warm} />
      </View>
      <View style={styles.infoBoxText}>
        <ThemedText style={styles.infoBoxTitle}>{t('challengeDetail.approvalInfoTitle')}</ThemedText>
        <ThemedText style={styles.infoBoxBody}>{t(isPrivate ? 'challengeDetail.approvalInfoBody' : 'challengeDetail.approvalInfoBodyListed')}</ThemedText>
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
  const needsGoalSetup = !!goalCategory && isChallengeGoal(goalCategory.key) && !(goalConfig && isGoalSetUp(goalConfig));

  // The server only sends request_counts to the challenge's creator.
  const isCreator = challenge?.request_counts !== undefined;
  const isJoined = !!challenge?.hasJoinedChallenge;
  const canSeeParticipants = isJoined || isCreator;
  const leaderboard = useChallengeLeaderboard(canSeeParticipants ? id : undefined);
  const requests = useJoinRequests(id, isCreator && (!!challenge?.isPrivate || !!challenge?.requires_approval));
  const sentInvites = useSentInvites(
    id,
    !!challenge && challenge.status !== 'draft' && !challenge.ended && (isCreator || !!challenge.hasJoinedChallenge),
  );
  const [allInvitesShown, setAllInvitesShown] = useState(false);

  // Back from goal setup: join as soon as the refreshed goal has a target. If you backed
  // out without one, this stays pending and the button still offers setup.
  useFocusEffect(
    useCallback(() => {
      if (!joinAfterSetup || !challenge || needsGoalSetup) return;
      setJoinAfterSetup(false);
      const direct =
        (!challenge.isPrivate && !challenge.requires_approval && !challenge.removed) ||
        isCreator ||
        !!challenge.invitedByCreator;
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
        {loading ? (
          <View style={styles.skeletons}>
            <Skeleton height={180} radius={BorderRadius.lg} />
            <Skeleton height={24} width="60%" />
            <Skeleton height={72} />
            <Skeleton height={72} />
          </View>
        ) : (
          <View style={styles.centered}>
            <ThemedText style={styles.errorText}>{t(getApiError(loadError))}</ThemedText>
          </View>
        )}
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
  const needsApproval = isPrivate || !!challenge.requires_approval;
  const canJoinDirectly = (!needsApproval && !challenge.removed) || isCreator || !!challenge.invitedByCreator;
  const hasEnded =
    isEnded ||
    myProgress?.state === 'completed' ||
    myProgress?.state === 'not_completed' ||
    daysLeft(challenge.end_date) === 0;

  const showApprovalBadge = isPending;
  const showPrivateBadge = !isPending && isPrivate && !isJoined;
  // A listed challenge's code is no secret, so it stays while a request is waiting.
  const showCodeBadge = !showPrivateBadge && (!showApprovalBadge || !isPrivate);

  const startsLabel = formatShortDate(challenge.start_date, lang);
  const goalLabel = category ? t(`goals.${category.key}`, { defaultValue: category.name }) : '';
  const schedule = scheduleText(challenge.schedule, t, lang);
  const mode = challenge.leaderboard_mode ?? 'unranked';

  const screenTitle = isPending
    ? t('challengeDetail.requestPendingTitle')
    : t('challengeDetail.challengeSuffix');

  const subLabel = isEnded
    ? t('challengeDetail.endedLabel', { label: formatShortDate(challenge.end_date, lang) })
    : isOngoing
      ? t('challengeDetail.startedLabel', { label: startsLabel })
      : t('challengeDetail.startsInLabel', { label: startsLabel });

  const about = [
    { label: t('challengeDetail.goalLine'), value: goalLabel },
    { label: t('challengeDetail.howOften'), value: schedule },
    {
      label: t('challengeDetail.dates'),
      value: `${startsLabel} – ${formatShortDate(challenge.end_date, lang)}`,
    },
  ];

  const progressPct = myProgress?.days_scheduled
    ? Math.round((myProgress.days_hit / myProgress.days_scheduled) * 100)
    : 0;

  const countTarget = challenge.schedule?.frequency === 'count' ? (challenge.schedule.target ?? 0) : null;
  const openDays = Math.min(daysLeft(challenge.end_date), durationDays(challenge.start_date, challenge.end_date));
  const outOfReach = countTarget != null && !isJoined && !isEnded && openDays < countTarget;
  let howLog = t('challengeDetail.howLogDaily', { goal: goalLabel });
  if (countTarget != null) howLog = t('challengeDetail.howLogCount', { goal: goalLabel, count: countTarget });
  else if (challenge.schedule?.frequency === 'weekly') howLog = t('challengeDetail.howLog', { goal: goalLabel, schedule });
  let howComplete = t('challengeDetail.howComplete');
  if (countTarget != null) howComplete = t('challengeDetail.howCompleteCount');
  else if (myProgress) {
    howComplete = t('challengeDetail.howCompleteMine', {
      required: myProgress.days_required,
      scheduled: myProgress.days_scheduled,
    });
  }
  const howItWorks = [howLog, howComplete, t(`challengeCreate.leaderboard_${mode}Desc`)];

  const topEntries = leaderboard.data && leaderboard.data.mode !== 'group' ? leaderboard.data.docs.slice(0, 3) : [];
  const participantCount =
    leaderboard.data?.mode === 'group' ? leaderboard.data.summary.participant_count : leaderboard.data?.totalDocs;
  const canDelete = isCreator && !(challenge.ended && (participantCount ?? 0) > 1);
  // An ended challenge has nothing to share, invite to or edit, so its menu can be empty.
  const hasMenu = !challenge.ended || !isCreator || canDelete;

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

  // iOS can't open one sheet over another, so the menu has to close first.
  function afterMenu(open: () => void) {
    setMoreOptionsVisible(false);
    setTimeout(open, 700);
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
  const facts = [
    showCodeBadge && code ? t('challengeLeaderboard.code', { code }) : null,
    phase === 'ongoing'
      ? t('challenges.dayOfLabel', {
          day: currentDay(challenge.start_date, challenge.end_date),
          total: durationDays(challenge.start_date, challenge.end_date),
        })
      : subLabel,
    phase === 'ongoing' ? t('challenges.daysLeft', { count: daysLeft(challenge.end_date) }) : null,
  ].filter((fact): fact is string => !!fact);

  const challengeHeader = (
    <View style={styles.headerBlock}>
      <View style={styles.header}>
        <Image source={image} style={styles.headerImage} />
        <View style={styles.headerInfo}>
          <ThemedText style={styles.title} numberOfLines={2}>{challenge.title}</ThemedText>
          {challenge.description ? (
            <ThemedText style={styles.description} numberOfLines={3}>{challenge.description}</ThemedText>
          ) : null}
        </View>
      </View>
      <View style={styles.chips}>
        <View style={[styles.chip, phase !== 'ended' && styles.chipOn]}>
          <ThemedText style={[styles.chipText, phase !== 'ended' && styles.chipTextOn]}>
            {t(`challengeDetail.phase_${phase}`)}
          </ThemedText>
        </View>
        {showApprovalBadge && <ApprovalBadge />}
        {showPrivateBadge && <PrivateBadge />}
        {facts.map((fact) => (
          <View key={fact} style={styles.chip}>
            <ThemedText style={styles.chipText}>{fact}</ThemedText>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: screenTitle,
          headerRight: () =>
            hasMenu ? (
              <Pressable hitSlop={12} onPress={() => setMoreOptionsVisible(true)}>
                <Ionicons name="ellipsis-vertical" size={18} color={Palette.base400} />
              </Pressable>
            ) : null,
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
              {!challenge.ended && (
                <SheetMenuItem
                  icon="share-social-outline"
                  title={t('challengeDetail.shareChallenge')}
                  description={t('challengeDetail.shareChallengeDesc')}
                  onPress={handleShare}
                />
              )}
              {!isCreator && (
                <>
                  {!challenge.ended && <View style={styles.sheetDivider} />}
                  <SheetMenuItem
                    icon="flag-outline"
                    title={t('challengeDetail.reportChallenge')}
                    description={t('challengeDetail.reportChallengeDesc')}
                    onPress={() => afterMenu(() => setReportVisible(true))}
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
              {canDelete && (
                <>
                  {!challenge.ended && <View style={styles.sheetDivider} />}
                  <SheetMenuItem
                    icon="trash-outline"
                    title={t('challengeDetail.deleteChallenge')}
                    description={t('challengeDetail.deleteChallengeDesc')}
                    onPress={() => afterMenu(() => setConfirm('delete'))}
                    danger
                  />
                </>
              )}
            </View>

            {isJoined && !isCreator && !challenge.ended && (
              <Pressable style={styles.leaveBtn} onPress={() => afterMenu(() => setConfirm('leave'))}>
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

        {isJoined && isOngoing && myProgress && (
          <View style={styles.progressCard}>
            <View style={styles.progressTop}>
              <View>
                <ThemedText style={styles.bigPct}>{progressPct}%</ThemedText>
                <ThemedText style={styles.muted}>{t('challengeLeaderboard.yourProgress')}</ThemedText>
              </View>
              <ThemedText style={styles.muted}>
                {t('challengeLeaderboard.daysDone', { completed: myProgress.days_hit, total: myProgress.days_scheduled })}
              </ThemedText>
            </View>
            <ProgressBar progress={progressPct} height={6} fillColor={Palette.primaryShade3} />
            {myProgress.days_hit < myProgress.days_required ? (
              <ThemedText style={styles.muted}>
                {t('challengeDetail.neededToComplete', { count: myProgress.days_required })}
              </ThemedText>
            ) : null}
          </View>
        )}

        <View>
          <ThemedText style={styles.sectionLabel}>{t('challengeDetail.aboutLabel')}</ThemedText>
          {about.map((line, i) => (
            <View key={line.label} style={[styles.infoLine, i > 0 && styles.lineBorder]}>
              <ThemedText style={styles.infoKey}>{line.label}</ThemedText>
              <ThemedText style={styles.infoVal} numberOfLines={2}>{line.value}</ThemedText>
            </View>
          ))}
        </View>

        <View style={styles.creatorRow}>
          <PersonAvatar uri={challenge.created_by.avatar} name={personName(challenge.created_by)} size={40} />
          <View style={styles.creatorText}>
            <ThemedText style={styles.muted}>{t('challenges.createdByLabel')}</ThemedText>
            <ThemedText style={styles.personName}>{personName(challenge.created_by)}</ThemedText>
            <ThemedText style={styles.muted}>
              {[
                t('challenges.completionRateLabel', { rate: Math.round((challenge.creatorCompletionRate ?? 0) * 100) }),
                t('challenges.challengesCreatedLabel', { count: challenge.creatorChallengesCreated }),
              ].join(' · ')}
            </ThemedText>
          </View>
        </View>

        <View>
          <ThemedText style={styles.sectionLabel}>{t('challengeDetail.howItWorksLink')}</ThemedText>
          {howItWorks.map((item) => (
            <View key={item} style={styles.bulletRow}>
              <View style={styles.bullet} />
              <ThemedText style={styles.bulletText}>{item}</ThemedText>
            </View>
          ))}
        </View>

        {needsApproval && isCreator && (
          <View style={styles.creatorPrivateBox}>
            <View style={styles.creatorPrivateIcon}>
              <Ionicons name={isPrivate ? 'lock-closed' : 'person-add'} size={16} color={Palette.white} />
            </View>
            <View style={styles.creatorPrivateText}>
              <ThemedText style={styles.creatorPrivateTitle}>{t(isPrivate ? 'challengeDetail.privateCreatorInfoTitle' : 'challengeDetail.approvalCreatorInfoTitle')}</ThemedText>
              <ThemedText style={styles.creatorPrivateBody}>{t(isPrivate ? 'challengeDetail.privateCreatorInfoBody' : 'challengeDetail.approvalCreatorInfoBody')}</ThemedText>
            </View>
          </View>
        )}

        {isCreator && needsApproval && (requests.data?.length ?? 0) > 0 && (
          <View style={styles.requests}>
            <ThemedText style={styles.sectionLabel}>
              {t('challengeDetail.joinRequestsHeader', { count: requests.data!.length })}
            </ThemedText>
            {requests.data!.map((person) => (
              <View key={person.user_id} style={styles.requestRow}>
                <PersonAvatar uri={person.avatar} name={personName(person)} size={36} />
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
          </View>
        )}

        {(sentInvites.data?.length ?? 0) > 0 && (
          <View style={styles.requests}>
            <ThemedText style={styles.sectionLabel}>
              {t('challengeDetail.sentInvitesHeader', { count: sentInvites.data!.length })}
            </ThemedText>
            {(allInvitesShown ? sentInvites.data! : sentInvites.data!.slice(0, SENT_INVITES_SHOWN)).map((invite, index) => (
              <View key={`${invite.user.user_id}-${index}`} style={styles.requestRow}>
                <PersonAvatar uri={invite.user.avatar} name={personName(invite.user)} size={36} />
                <ThemedText style={styles.requestName} numberOfLines={1}>{personName(invite.user)}</ThemedText>
                <ThemedText style={[styles.inviteState, invite.status === 'declined' && styles.inviteStateDeclined]}>
                  {t(invite.status === 'declined' ? 'challengeDetail.inviteDeclined' : 'challengeDetail.invitePending')}
                </ThemedText>
              </View>
            ))}
            {sentInvites.data!.length > SENT_INVITES_SHOWN ? (
              <Pressable hitSlop={8} onPress={() => setAllInvitesShown((shown) => !shown)} accessibilityRole="button">
                <ThemedText style={styles.inviteToggle}>
                  {allInvitesShown
                    ? t('challengeDetail.showFewerInvites')
                    : t('challengeDetail.showAllInvites', { count: sentInvites.data!.length })}
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        )}

        {!canJoinDirectly && !isJoined && !isPending && <ApprovalInfoBox isPrivate={isPrivate} />}

        {canSeeParticipants && participantCount != null && participantCount > 0 && (
          <View>
            <View style={styles.participantsHeader}>
              <ThemedText style={[styles.sectionLabel, styles.noMargin]}>
                {t('challenges.participantsCount', { count: participantCount })}
              </ThemedText>
              <Pressable
                hitSlop={8}
                onPress={() => router.push({ pathname: '/(screens)/challenge-leaderboard', params: { id: challenge.id } })}
              >
                <ThemedText style={styles.leaderboardLink}>{t('challengeDetail.viewLeaderboardLink')}</ThemedText>
              </Pressable>
            </View>
            {topEntries.map((entry, i) => (
              <View key={entry.id} style={[styles.personRow, i > 0 && styles.lineBorder]}>
                {entry.rank != null && (
                  <ThemedText style={[styles.rank, entry.rank === 1 && styles.rankFirst]}>{entry.rank}</ThemedText>
                )}
                <PersonAvatar uri={entry.user?.avatar} name={personName(entry.user)} size={34} />
                <ThemedText style={[styles.personName, styles.flex]} numberOfLines={1}>{personName(entry.user)}</ThemedText>
                <ThemedText style={styles.pct}>
                  {entry.days_scheduled ? Math.round((entry.days_hit / entry.days_scheduled) * 100) : 0}%
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        <View style={styles.ctaSpacerBottom} />
      </ScrollView>

      {/* ── Fixed CTA ── */}
      <View style={styles.ctaContainer}>
        {actionError ? <ThemedText style={styles.errorText}>{t(getApiError(actionError))}</ThemedText> : null}
        {outOfReach && !isPending && !isDraft && !actionError ? (
          <ThemedText style={styles.goalHint}>{t('errors.challengeNotEnoughDaysLeft')}</ThemedText>
        ) : null}
        {!isJoined && !isPending && !isEnded && needsGoalSetup && !outOfReach && !actionError ? (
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
        {!isDraft && !isEnded && !isJoined && !isPending && !canJoinDirectly && (
          <ThemedButton
            label={t(joinLabelKey('request'))}
            onPress={handleJoin}
            disabled={joinBusy || outOfReach}
            icon={<Ionicons name="person-add-outline" size={16} color={Palette.white} />}
          />
        )}
        {!isDraft && !isEnded && !isJoined && !isPending && canJoinDirectly && (
          <ThemedButton
            label={t(joinLabelKey('join'))}
            onPress={handleJoin}
            disabled={joinBusy || outOfReach}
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
  headerBlock: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  chip: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
  },
  chipOn: { backgroundColor: Palette.secondaryTint },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base300 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.primaryShade3 },
  progressCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  progressTop: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  bigPct: { fontFamily: Fonts.bold, fontSize: 32, lineHeight: 38, color: Palette.white },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
    marginBottom: Spacing.xs,
  },
  noMargin: { marginBottom: 0 },
  infoLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  lineBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  infoKey: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  infoVal: {
    flex: 1,
    textAlign: 'right',
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  creatorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  creatorText: { flex: 1, gap: 2 },
  personName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
  bulletRow: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 3 },
  bullet: { width: 5, height: 5, borderRadius: 3, backgroundColor: Palette.base500, marginTop: 8 },
  bulletText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base300,
  },
  requests: { gap: Spacing.sm },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm + 2 },
  rank: {
    width: 18,
    textAlign: 'center',
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  rankFirst: { color: Palette.accent },
  flex: { flex: 1 },
  pct: { fontFamily: Fonts.bold, fontSize: FontSizes.sm, color: Palette.white },
  skeletons: { padding: Spacing.lg, gap: Spacing.md },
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
  inviteState: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.accent,
  },
  inviteStateDeclined: { color: Palette.base400 },
  inviteToggle: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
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
    gap: Spacing.lg,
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

  // ── Progress ──

  // ── Goal ──

  // ── Creator ──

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

  // ── Misc ──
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
    backgroundColor: Palette.background,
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
    backgroundColor: Palette.primaryShade1,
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
    height: StyleSheet.hairlineWidth,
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
