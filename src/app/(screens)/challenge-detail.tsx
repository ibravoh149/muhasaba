import { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import {
  ApprovalBadge,
  type ChallengeData,
  CodeBadge,
  Divider,
  PrivateBadge,
  StatColumn,
  StatDivider,
  StatusPill,
} from '@/components/challenge-card';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';

// ─── Mock data ────────────────────────────────────────────────────────────────

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

const MOCK_CREATOR = {
  name: 'Sadia Haruna',
  completionRate: 82,
  challengesCreated: 12,
  membersJoined: 300,
};

const HOW_IT_WORKS = [
  'Update your daily Fajr target.',
  'Stay consistent for 30 days.',
  'Build a strong habit with the community.',
];

const TOP_PARTICIPANTS = [
  { name: 'Ibrahim', targets: 27 },
  { name: 'Uthman', targets: 25 },
  { name: 'Mutmaina', targets: 24 },
];

const MOCK_CHALLENGES: Record<string, ChallengeData> = {
  '1': {
    id: '1',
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
    howItWorks: HOW_IT_WORKS,
    topParticipants: TOP_PARTICIPANTS.map((p) => ({ name: p.name })),
  },
  '2': {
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
    joinStatus: 'joined',
    progress: { completed: 5, total: 30, streak: 11, rank: 3 },
    howItWorks: HOW_IT_WORKS,
    topParticipants: TOP_PARTICIPANTS,
  },
  '3': {
    id: '3',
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
    joinStatus: 'not_joined',
    howItWorks: HOW_IT_WORKS,
  },
  '4': {
    id: '4',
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
    joinStatus: 'pending',
    howItWorks: HOW_IT_WORKS,
  },
  '5': {
    id: '5',
    code: 'BROTHERS-001',
    image: PLACEHOLDER_IMAGE,
    title: 'Brothers Fajr Accountability',
    description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
    isPrivate: true,
    phase: 'ongoing',
    participants: 50,
    startsLabel: '3 days ago',
    duration: '30 days',
    daysLeft: 27,
    goal: 'To pray Fajr on time everyday.',
    creator: { ...MOCK_CREATOR, name: 'You' },
    joinStatus: 'joined',
    createdByMe: true,
    howItWorks: HOW_IT_WORKS,
    topParticipants: TOP_PARTICIPANTS,
  },
};

// ─── Medal icon ───────────────────────────────────────────────────────────────

const MEDAL_COLORS = ['#F5CB10', '#99A1AF', '#DC8233'] as const;

function MedalIcon({ rank }: Readonly<{ rank: number }>) {
  return (
    <View style={[styles.medal, { backgroundColor: MEDAL_COLORS[rank] ?? Palette.base500 }]}>
      <ThemedText style={styles.medalText}>{rank + 1}</ThemedText>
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

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [moreOptionsVisible, setMoreOptionsVisible] = useState(false);
  const [leaveConfirmVisible, setLeaveConfirmVisible] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);

  const challenge = MOCK_CHALLENGES[id ?? '1'] ?? MOCK_CHALLENGES['1'];
  const { isPrivate, phase, joinStatus, code, progress, howItWorks, topParticipants, creator, createdByMe } = challenge;

  const isOngoing = phase === 'ongoing';
  const isJoined = joinStatus === 'joined';
  const isPending = joinStatus === 'pending';

  const showApprovalBadge = isPending;
  const showPrivateBadge = !isPending && isPrivate && !isJoined;
  const showCodeBadge = !showApprovalBadge && !showPrivateBadge;

  const screenTitle = isPending
    ? t('challengeDetail.requestPendingTitle')
    : `${code ?? challenge.title} ${t('challengeDetail.challengeSuffix')}`;

  const subLabel = isOngoing
    ? t('challengeDetail.startedLabel', { label: challenge.startsLabel })
    : t('challengeDetail.startsInLabel', { label: challenge.startsLabel });

  const stats = [
    {
      icon: 'people-outline',
      label: t('challenges.participantsStat'),
      value: String(challenge.participants),
    },
    {
      icon: 'calendar-outline',
      label: t('challenges.startsStat'),
      value: challenge.startsLabel,
    },
    {
      icon: 'time-outline',
      label: t('challenges.durationStat'),
      value: challenge.duration,
    },
    ...(isOngoing && challenge.daysLeft != null
      ? [{
          icon: 'hourglass-outline',
          label: t('challenges.daysLeftStat'),
          value: `${challenge.daysLeft}`,
        }]
      : []),
  ];

  const progressPct = progress
    ? Math.round((progress.completed / progress.total) * 100)
    : 0;

  function handleCta() {
    if (isJoined && isOngoing) {
      router.push({ pathname: '/(screens)/challenge-progress', params: { id: challenge.id } });
    } else if (!isJoined && !isPending) {
      router.push({ pathname: '/(screens)/challenge-joined', params: { id: challenge.id } });
    }
  }

  async function handleShare() {
    await Share.share({ message: `Join the ${challenge.title} challenge on Muhasaba! Code: ${challenge.code}` });
  }

  function handleLeaveConfirm() {
    setLeaveConfirmVisible(false);
    setMoreOptionsVisible(false);
    setHasLeft(true);
  }

  // ── Challenge header (shared between normal and left state) ──────────────────
  const challengeHeader = (
    <>
      <View style={styles.header}>
        <Image source={challenge.image} style={styles.headerImage} />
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
              {createdByMe && (
                <>
                  <Pressable
                    style={styles.sheetMenuItem}
                    onPress={() => { setMoreOptionsVisible(false); router.push('/(screens)/challenge-create'); }}
                  >
                    <View style={styles.sheetMenuIcon}>
                      <Ionicons name="settings-outline" size={20} color={Palette.white} />
                    </View>
                    <View style={styles.sheetMenuText}>
                      <ThemedText style={styles.sheetMenuTitle}>{t('challengeDetail.challengeSettings')}</ThemedText>
                      <ThemedText style={styles.sheetMenuDesc}>{t('challengeDetail.challengeSettingsDesc')}</ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Palette.base500} />
                  </Pressable>
                  <View style={styles.sheetDivider} />
                </>
              )}

              <Pressable
                style={styles.sheetMenuItem}
                onPress={() => { setMoreOptionsVisible(false); router.push({ pathname: '/(screens)/challenge-invite', params: { id: challenge.id } }); }}
              >
                <View style={styles.sheetMenuIcon}>
                  <Ionicons name="people-outline" size={20} color={Palette.white} />
                </View>
                <View style={styles.sheetMenuText}>
                  <ThemedText style={styles.sheetMenuTitle}>{t('challengeDetail.inviteMembers')}</ThemedText>
                  <ThemedText style={styles.sheetMenuDesc}>{t('challengeDetail.inviteMembersDesc')}</ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Palette.base500} />
              </Pressable>

              <View style={styles.sheetDivider} />

              <Pressable style={styles.sheetMenuItem} onPress={handleShare}>
                <View style={styles.sheetMenuIcon}>
                  <Ionicons name="share-social-outline" size={20} color={Palette.white} />
                </View>
                <View style={styles.sheetMenuText}>
                  <ThemedText style={styles.sheetMenuTitle}>{t('challengeDetail.shareChallenge')}</ThemedText>
                  <ThemedText style={styles.sheetMenuDesc}>{t('challengeDetail.shareChallengeDesc')}</ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={Palette.base500} />
              </Pressable>
            </View>

            {isJoined && (
              <Pressable style={styles.leaveBtn} onPress={() => setLeaveConfirmVisible(true)}>
                <ThemedText style={styles.leaveBtnText}>{t('challengeDetail.leaveChallengeBtn')}</ThemedText>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* ── Leave confirmation modal ── */}
      <Modal
        visible={leaveConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLeaveConfirmVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <ThemedText style={styles.confirmTitle}>{t('challengeDetail.leaveConfirmTitle')}</ThemedText>
            <ThemedText style={styles.confirmBody}>{t('challengeDetail.leaveConfirmBody')}</ThemedText>
            <Pressable style={styles.confirmLeaveBtn} onPress={handleLeaveConfirm}>
              <ThemedText style={styles.confirmLeaveBtnText}>{t('challengeDetail.leaveConfirmBtn')}</ThemedText>
            </Pressable>
            <Pressable hitSlop={12} onPress={() => setLeaveConfirmVisible(false)} style={styles.confirmCancelBtn}>
              <ThemedText style={styles.confirmCancelText}>{t('common.cancel')}</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>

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
        {/* ── Challenge header ── */}
        <View style={styles.header}>
          <Image source={challenge.image} style={styles.headerImage} />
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
        {isJoined && isOngoing && progress && (
          <>
            <Divider />
            <View style={styles.progressSection}>
              <ThemedText style={styles.sectionTitle}>{t('challenges.yourProgressLabel')}</ThemedText>
              <ThemedText style={styles.progressDays}>
                {t('challenges.daysCompletedLabel', { completed: progress.completed, total: progress.total })}
              </ThemedText>
              <ProgressBar progress={progressPct / 100} height={6} fillColor={Palette.primaryShade3} />
              <View style={styles.progressMeta}>
                <ThemedText style={styles.progressPct}>{progressPct}%</ThemedText>
                <ThemedText style={styles.streakText}>
                  🔥 {t('challenges.streakLabel')}: {progress.streak} {t('challengeDetail.days')}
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
              <ThemedText style={styles.goalDescription}>{challenge.goal}</ThemedText>
            </View>
          </View>

          {howItWorks && howItWorks.length > 0 && (
            <View style={styles.howItWorks}>
              <Pressable hitSlop={8}>
                <ThemedText style={styles.howItWorksLink}>{t('challengeDetail.howItWorksLink')}</ThemedText>
              </Pressable>
              {howItWorks.map((item) => (
                <View key={item} style={styles.checkItem}>
                  <Ionicons name="checkmark" size={14} color={Palette.primaryShade3} />
                  <ThemedText style={styles.checkItemText}>{item}</ThemedText>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ── Private creator info box ── */}
        {isPrivate && createdByMe && (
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

        {/* ── Approval required info box (private, not joined, not pending) ── */}
        {isPrivate && !isJoined && !isPending && !createdByMe && (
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
              {creator.avatarUri ? (
                <Image source={{ uri: creator.avatarUri }} style={styles.avatarImage} />
              ) : (
                <Ionicons name="person-outline" size={20} color={Palette.base400} />
              )}
            </View>
            <View>
              <ThemedText style={styles.createdByLabel}>{t('challenges.createdByLabel')}</ThemedText>
              <ThemedText style={styles.creatorName}>{creator.name}</ThemedText>
            </View>
          </View>
          <View style={styles.creatorStats}>
            <View style={styles.creatorStat}>
              <Ionicons name="star" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.completionRateLabel', { rate: creator.completionRate })}
              </ThemedText>
            </View>
            <View style={styles.creatorStat}>
              <Ionicons name="trophy" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.challengesCreatedLabel', { count: creator.challengesCreated })}
              </ThemedText>
            </View>
            {creator.membersJoined != null && (
              <View style={styles.creatorStat}>
                <Ionicons name="people" size={12} color={Palette.accent} />
                <ThemedText style={styles.creatorStatText}>
                  {t('challengeDetail.membersJoined', { count: creator.membersJoined })}
                </ThemedText>
              </View>
            )}
          </View>
        </View>

        {/* ── Participants ── */}
        {!isPending && topParticipants && topParticipants.length > 0 && (
          <>
            <Divider />
            <View style={styles.participantsHeader}>
              <ThemedText style={styles.sectionTitle}>
                {t('challengeDetail.participantsHeader', { count: challenge.participants })}
              </ThemedText>
              <Pressable
                hitSlop={8}
                onPress={() => router.push({ pathname: '/(screens)/challenge-leaderboard', params: { id: challenge.id } })}
              >
                <ThemedText style={styles.leaderboardLink}>{t('challengeDetail.viewLeaderboardLink')}</ThemedText>
              </Pressable>
            </View>
            <View style={styles.participantsList}>
              {topParticipants.slice(0, 3).map((p, i) => (
                <View key={p.name} style={styles.participantItem}>
                  <MedalIcon rank={i} />
                  <View style={styles.participantInfo}>
                    <ThemedText style={styles.participantName}>{p.name}</ThemedText>
                    {p.targets != null && (
                      <ThemedText style={styles.participantTargets}>
                        {t('challengeDetail.targetsLabel', { count: p.targets })}
                      </ThemedText>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        <View style={styles.ctaSpacerBottom} />
      </ScrollView>

      {/* ── Fixed CTA ── */}
      <View style={styles.ctaContainer}>
        {isJoined && isOngoing && (
          <ThemedButton label={t('challengeDetail.updateTodayBtn')} onPress={handleCta} />
        )}
        {isJoined && !isOngoing && (
          <ThemedButton label={t('challengeDetail.goToMyChallengesBtn')} onPress={() => router.back()} variant="secondary" />
        )}
        {!isJoined && isPending && (
          <ThemedButton label={t('challengeDetail.cancelRequestBtn')} onPress={() => {}} variant="secondary" />
        )}
        {!isJoined && !isPending && isPrivate && (
          <ThemedButton
            label={t('challenges.requestJoinBtn')}
            onPress={handleCta}
            icon={<Ionicons name="person-add-outline" size={16} color={Palette.white} />}
          />
        )}
        {!isJoined && !isPending && !isPrivate && (
          <ThemedButton
            label={t('challenges.joinBtn')}
            onPress={handleCta}
            icon={<Ionicons name="person-add-outline" size={16} color={Palette.white} />}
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
    alignItems: 'center',
    gap: Spacing.sm,
  },
  checkItemText: {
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
