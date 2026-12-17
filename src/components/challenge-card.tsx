import { Image, type ImageRequireSource, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Ionicons } from "@expo/vector-icons";

import { ProgressBar } from "@/components/progress-bar";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  BorderWidth,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";

export type ChallengePrivacy = "public" | "private";
export type ChallengePhase = "upcoming" | "ongoing" | "ended";
export type JoinStatus = "not_joined" | "pending" | "joined";

export interface ChallengeCreator {
  name: string;
  avatarUri?: string;
  completionRate: number;
  challengesCreated: number;
  membersJoined?: number;
}

export interface ChallengeProgress {
  daysHit: number;
  daysScheduled: number;
  // ceil(70% of daysScheduled): hitting this many completes the challenge.
  daysRequired: number;
}

export interface ChallengeData {
  id: string;
  code?: string;
  image: ImageRequireSource;
  title: string;
  description: string;
  isPrivate: boolean;
  phase: ChallengePhase;
  participants: number;
  startsLabel: string;
  duration: string;
  daysLeft?: number;
  goal: string;
  creator: ChallengeCreator;
  joinStatus: JoinStatus;
  // The goal, so 'Update' can open its log.
  category?: { id: string; key: string };
  progress?: ChallengeProgress;
  createdByMe?: boolean;
  isCreator?: boolean;
  howItWorks?: string[];
  topParticipants?: { name: string; targets?: number }[];
}

export interface ChallengeCardProps {
  challenge: ChallengeData;
  onJoin?: () => void;
  onRequestJoin?: () => void;
  onViewLeaderboard?: () => void;
  onUpdate?: () => void;
  onViewChallenge?: () => void;
  onMenuPress?: () => void;
  onCopyCode?: () => void;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

export function Divider() {
  return <View style={styles.divider} />;
}

export function CodeBadge({
  code,
  onCopy,
}: Readonly<{ code: string; onCopy?: () => void }>) {
  return (
    <Pressable style={styles.codeBadge} onPress={onCopy} hitSlop={8}>
      <ThemedText style={styles.codeBadgeText}>{code}</ThemedText>
      <Ionicons name="copy-outline" size={12} color={Palette.base400} />
    </Pressable>
  );
}

export function PrivateBadge({ onCopy }: Readonly<{ onCopy?: () => void }>) {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.privateBadge} onPress={onCopy} hitSlop={8}>
      <ThemedText style={styles.privateBadgeText}>
        {t("challenges.privateChallengeBadge")}
      </ThemedText>
      <Ionicons name="copy-outline" size={12} color={Palette.white} />
    </Pressable>
  );
}

export function ApprovalBadge() {
  const { t } = useTranslation();
  return (
    <View style={styles.approvalBadge}>
      <ThemedText style={styles.approvalBadgeText}>
        {t("challenges.approvalRequiredBadge")}
      </ThemedText>
    </View>
  );
}

export function StatusPill({ phase }: Readonly<{ phase: ChallengePhase }>) {
  const { t } = useTranslation();
  return (
    <View style={[styles.statusPill, phase === "ended" && styles.statusPillEnded]}>
      <ThemedText style={[styles.statusPillText, phase === "ended" && styles.statusPillTextEnded]}>
        {phase === "upcoming"
          ? t("challenges.upcomingBadge")
          : phase === "ended"
            ? t("challenges.endedBadge")
            : t("challenges.ongoingBadge")}
      </ThemedText>
    </View>
  );
}

function JoinedPill({ outline }: Readonly<{ outline?: boolean }>) {
  const { t } = useTranslation();
  return (
    <View style={[styles.joinedPill, outline && styles.joinedPillOutline]}>
      <ThemedText style={[styles.joinedPillText, outline && styles.joinedPillTextOutline]}>
        {t("challenges.joinedBadge")}
      </ThemedText>
    </View>
  );
}

export function StatColumn({
  icon,
  label,
  value,
}: Readonly<{ icon: string; label: string; value: string }>) {
  return (
    <View style={styles.statCol}>
      <Ionicons name={icon as never} size={20} color={Palette.base400} />
      <ThemedText style={styles.statLabel}>{label}</ThemedText>
      <ThemedText style={styles.statValue}>{value}</ThemedText>
    </View>
  );
}

export function StatDivider() {
  return <View style={styles.statDivider} />;
}

// ─── Main card ────────────────────────────────────────────────────────────────

export function ChallengeCard({
  challenge,
  onJoin,
  onRequestJoin,
  onViewLeaderboard,
  onUpdate,
  onViewChallenge,
  onMenuPress,
  onCopyCode,
}: Readonly<ChallengeCardProps>) {
  const { t } = useTranslation();
  const { isPrivate, phase, joinStatus, code, progress } = challenge;

  const isOngoing = phase === "ongoing";
  const isJoined = joinStatus === "joined";
  const isPending = joinStatus === "pending";

  // Which header badge to show
  const showApprovalBadge = isPending;
  const showPrivateBadge = !isPending && isPrivate && !isJoined;
  const showCodeBadge = !showApprovalBadge && !showPrivateBadge;

  // Stats configuration
  const stats = [
    {
      icon: "people-outline",
      label: t("challenges.participantsStat"),
      value: String(challenge.participants),
    },
    {
      icon: "calendar-outline",
      label: t("challenges.startsStat"),
      value: challenge.startsLabel,
    },
    {
      icon: "time-outline",
      label: t("challenges.durationStat"),
      value: challenge.duration,
    },
    ...(isOngoing && !isJoined && challenge.daysLeft != null
      ? [
          {
            icon: "hourglass-outline",
            label: t("challenges.daysLeftStat"),
            value: `${challenge.daysLeft}`,
          },
        ]
      : []),
  ];

  const progressPct = progress?.daysScheduled
    ? Math.round((progress.daysHit / progress.daysScheduled) * 100)
    : 0;

  return (
    <View style={styles.card}>
      {/* ── Header row ── */}
      <View style={styles.headerRow}>
        <Image source={challenge.image} style={styles.challengeImage} />

        <View style={styles.headerContent}>
          <View style={styles.headerBadge}>
            {showApprovalBadge && <ApprovalBadge />}
            {showPrivateBadge && <PrivateBadge onCopy={onCopyCode} />}
            {showCodeBadge && code && (
              <CodeBadge code={code} onCopy={onCopyCode} />
            )}
          </View>
          {/* ── Title & description ── */}
          <ThemedText style={styles.title} numberOfLines={2}>{challenge.title}</ThemedText>
          <ThemedText style={styles.description} numberOfLines={2}>
            {challenge.description}
          </ThemedText>
        </View>

        <Pressable onPress={onMenuPress} hitSlop={12} style={styles.menuBtn}>
          <Ionicons
            name="ellipsis-vertical"
            size={18}
            color={Palette.base400}
          />
        </Pressable>
      </View>

      {/* ── Status row ── */}
      <View style={styles.statusRow}>
        {isJoined && isOngoing && (
          <>
            <ThemedText style={styles.daysLeftText}>
              {t("challenges.daysLeft", { count: challenge.daysLeft ?? 0 })}
            </ThemedText>
            <JoinedPill />
          </>
        )}
        {isJoined && !isOngoing && (
          <>
            <JoinedPill outline />
            <StatusPill phase={phase} />
          </>
        )}
        {!isJoined && (
          <>
            <View style={styles.statusSpacer} />
            <StatusPill phase={phase} />
          </>
        )}
      </View>

      {/* ── Progress (joined + ongoing only) ── */}
      {isJoined && isOngoing && progress && (
        <>
          <Divider />
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <View>
                <ThemedText style={styles.progressTitle}>
                  {t("challenges.yourProgressLabel")}
                </ThemedText>
                <ThemedText style={styles.progressDays}>
                  {t("challenges.daysCompletedLabel", {
                    completed: progress.daysHit,
                    total: progress.daysScheduled,
                  })}
                </ThemedText>
              </View>
              <View style={styles.streakBox}>
                <ThemedText style={styles.streakValue}>
                  {progress.daysRequired}
                </ThemedText>
                <ThemedText style={styles.streakLabel}>
                  {t("challenges.daysNeededLabel")}
                </ThemedText>
              </View>
            </View>
            <View style={styles.progressCard}>
              <View style={styles.progressCardHeader}>
                <ThemedText style={styles.progressPct}>
                  {progressPct}%
                </ThemedText>
                <ThemedText style={styles.progressCardLabel}>
                  {t("challenges.yourProgressLabel")}
                </ThemedText>
              </View>
              <ProgressBar
                progress={progressPct}
                height={6}
                fillColor={Palette.primaryShade3}
              />
            </View>
          </View>
        </>
      )}

      {/* ── Stats ── */}
      <Divider />
      <View style={styles.statsRow}>
        {stats.map((s, i) => (
          <View key={s.label} style={styles.statEntry}>
            {i > 0 && <StatDivider />}
            <StatColumn icon={s.icon} label={s.label} value={s.value} />
          </View>
        ))}
      </View>

      {/* ── Goal & Creator (not shown when joined) ── */}
      {!isJoined && (
        <>
          <Divider />
          <View style={styles.goalRow}>
            <View style={styles.goalIcon}>
              <Ionicons
                name="flag-outline"
                size={16}
                color={Palette.primaryShade3}
              />
            </View>
            <View style={styles.goalText}>
              <ThemedText style={styles.goalTitle}>
                {t("challenges.challengeGoalLabel")}
              </ThemedText>
              <ThemedText style={styles.goalDescription}>
                {challenge.goal}
              </ThemedText>
            </View>
          </View>

          <Divider />
          <View style={styles.creatorRow}>
            <View style={styles.creatorAvatar}>
              {challenge.creator.avatarUri ? (
                <Image
                  source={{ uri: challenge.creator.avatarUri }}
                  style={styles.avatarImage}
                />
              ) : (
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={Palette.base400}
                />
              )}
            </View>
            <View style={styles.creatorInfo}>
              <ThemedText style={styles.createdByLabel}>
                {t("challenges.createdByLabel")}
              </ThemedText>
              <ThemedText style={styles.creatorName}>
                {challenge.creator.name}
              </ThemedText>
            </View>
            <View style={styles.creatorStats}>
              <View style={styles.creatorStat}>
                <Ionicons name="star" size={12} color={Palette.accent} />
                <ThemedText style={styles.creatorStatText}>
                  {t("challenges.completionRateLabel", {
                    rate: challenge.creator.completionRate,
                  })}
                </ThemedText>
              </View>
              <View style={styles.creatorStat}>
                <Ionicons name="trophy" size={12} color={Palette.accent} />
                <ThemedText style={styles.creatorStatText}>
                  {t("challenges.challengesCreatedLabel", {
                    count: challenge.creator.challengesCreated,
                  })}
                </ThemedText>
              </View>
            </View>
          </View>
        </>
      )}

      {/* ── CTA ── */}
      <Divider />
      {isJoined && isOngoing && (
        <View style={styles.ctaRow}>
          <Pressable style={styles.outlineBtn} onPress={onViewLeaderboard}>
            <ThemedText style={styles.outlineBtnText} numberOfLines={1}>
              {t("challenges.viewLeaderboardBtn")}
            </ThemedText>
          </Pressable>
          <ThemedButton
            label={t("challenges.updateBtn")}
            onPress={onUpdate ?? (() => {})}
            fullWidth={false}
            style={styles.ctaFlex}
          />
        </View>
      )}
      {isJoined && !isOngoing && (
        <ThemedButton
          label={t("challenges.viewChallengeBtn")}
          variant="secondary"
          onPress={onViewChallenge ?? (() => {})}
        />
      )}
      {!isJoined && isPending && (
        <ThemedButton
          label={t("challenges.requestPendingBtn")}
          variant="secondary"
          disabled
        />
      )}
      {!isJoined && !isPending && isPrivate && (
        <ThemedButton
          label={t("challenges.requestJoinBtn")}
          onPress={onRequestJoin ?? (() => {})}
          icon={
            <Ionicons
              name="person-add-outline"
              size={16}
              color={Palette.white}
            />
          }
        />
      )}
      {!isJoined && !isPending && !isPrivate && (
        <ThemedButton
          label={t("challenges.joinBtn")}
          onPress={onJoin ?? (() => {})}
          icon={
            <Ionicons
              name="person-add-outline"
              size={16}
              color={Palette.white}
            />
          }
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },

  divider: {
    height: BorderWidth.thin,
    backgroundColor: Palette.base700,
    marginVertical: Spacing.md,
  },

  // ── Header ──
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  challengeImage: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
  },
  headerContent: {
    flex: 1,
    gap: 2,
  },
  headerBadge: {},
  menuBtn: {
    padding: 4,
  },

  // ── Badges ──
  codeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
    alignSelf: "flex-start",
  },
  codeBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base200,
  },
  privateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Palette.base900,
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
    alignSelf: "flex-start",
  },
  privateBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  approvalBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(220, 130, 51, 0.15)",
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
    alignSelf: "flex-start",
  },
  approvalBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.warm,
  },

  // ── Title / description ──
  title: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    marginBottom: Spacing.xs,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    lineHeight: 20,
  },

  // ── Status row ──
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
    paddingLeft: 56 + Spacing.sm,
  },
  statusSpacer: {
    flex: 1,
  },
  statusPill: {
    backgroundColor: Palette.primaryShade3,
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
  },
  statusPillText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.background,
  },
  statusPillEnded: {
    backgroundColor: Palette.primaryShade1,
  },
  statusPillTextEnded: {
    color: Palette.base300,
  },
  joinedPill: {
    backgroundColor: Palette.primaryShade3,
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.md,
  },
  joinedPillOutline: {
    backgroundColor: "transparent",
    borderWidth: BorderWidth.default,
    borderColor: Palette.primaryShade3,
  },
  joinedPillText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.background,
  },
  joinedPillTextOutline: {
    color: Palette.primaryShade3,
  },
  daysLeftText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },

  // ── Progress ──
  progressSection: {
    gap: Spacing.sm,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  progressTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  progressDays: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    marginTop: 2,
  },
  streakBox: {
    alignItems: "flex-end",
  },
  streakValue: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  streakLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    marginTop: 2,
  },
  progressCard: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  progressCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  progressPct: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  progressCardLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── Stats ──
  statsRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  statEntry: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  statCol: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  statLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
    textAlign: "center",
  },
  statValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    textAlign: "center",
  },
  statDivider: {
    width: BorderWidth.thin,
    alignSelf: "stretch",
    backgroundColor: Palette.base700,
    marginHorizontal: 2,
  },

  // ── Goal ──
  goalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  goalIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  goalText: {
    flex: 1,
  },
  goalTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  goalDescription: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    marginTop: 2,
  },

  // ── Creator ──
  creatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  creatorAvatar: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 36,
    height: 36,
  },
  creatorInfo: {
    gap: 2,
  },
  createdByLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  creatorName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  creatorStats: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  creatorStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  creatorStatText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  // ── CTA ──
  ctaRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  ctaFlex: {
    flex: 1,
  },
  outlineBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: BorderRadius.full,
    borderWidth: BorderWidth.default,
    borderColor: Palette.base600,
    minHeight: 48,
    paddingHorizontal: Spacing.md,
  },
  outlineBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
});
