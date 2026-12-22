import { Image, type ImageRequireSource, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Ionicons } from "@expo/vector-icons";

import { PressableScale } from "@/components/motion";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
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
  needsApproval?: boolean;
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
  onViewChallenge?: () => void;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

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

// ─── Main card ────────────────────────────────────────────────────────────────

export function ChallengeCard({ challenge, onJoin, onRequestJoin, onViewChallenge }: Readonly<ChallengeCardProps>) {
  const { t } = useTranslation();
  const { isPrivate, phase, joinStatus, code, progress } = challenge;

  const isOngoing = phase === "ongoing";
  const isJoined = joinStatus === "joined";
  const isPending = joinStatus === "pending";
  const hideCode = !isJoined && (isPending || isPrivate);

  const when =
    phase === "ended"
      ? t("challenges.endedBadge")
      : t(isOngoing ? "challengeDetail.startedLabel" : "challengeDetail.startsInLabel", { label: challenge.startsLabel });
  const meta = [
    t("challenges.participantsCount", { count: challenge.participants }),
    when,
    isOngoing && challenge.daysLeft != null ? t("challenges.daysLeft", { count: challenge.daysLeft }) : challenge.duration,
  ].join(" · ");

  const progressPct = progress?.daysScheduled ? Math.round((progress.daysHit / progress.daysScheduled) * 100) : 0;

  let action: { label: string; onPress?: () => void } | null = null;
  if (!isJoined && !isPending) {
    action = isPrivate || challenge.needsApproval
      ? { label: t("challenges.askToJoinShort"), onPress: onRequestJoin }
      : { label: t("challenges.joinShort"), onPress: onJoin };
  }

  return (
    <PressableScale
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onViewChallenge}
      accessibilityRole="button"
    >
      <View style={styles.headerRow}>
        <Image source={challenge.image} style={styles.challengeImage} />
        <View style={styles.headerContent}>
          <ThemedText style={styles.title} numberOfLines={1}>{challenge.title}</ThemedText>
          {challenge.description ? (
            <ThemedText style={styles.description} numberOfLines={1}>{challenge.description}</ThemedText>
          ) : null}
        </View>
        {action ? (
          <Pressable style={styles.actionPill} onPress={action.onPress} hitSlop={6} accessibilityRole="button">
            <ThemedText style={styles.actionPillText}>{action.label}</ThemedText>
          </Pressable>
        ) : (
          <View style={styles.statePill}>
            <ThemedText style={styles.statePillText}>
              {t(isJoined ? "challenges.joinedBadge" : "challenges.pendingShort")}
            </ThemedText>
          </View>
        )}
      </View>

      <View style={styles.metaRow}>
        <ThemedText style={[styles.meta, styles.metaGrow]} numberOfLines={2}>{meta}</ThemedText>
        {hideCode ? (
          isPrivate ? <Ionicons name="lock-closed-outline" size={14} color={Palette.base400} /> : null
        ) : code ? (
          <ThemedText style={styles.meta}>{t("challengeLeaderboard.code", { code })}</ThemedText>
        ) : null}
      </View>

      {isJoined && isOngoing && progress ? (
        <View style={styles.progressBlock}>
          <ProgressBar progress={progressPct} height={4} fillColor={Palette.primaryShade3} />
          <View style={styles.metaRow}>
            <ThemedText style={styles.meta}>
              {t("challengeLeaderboard.daysDone", { completed: progress.daysHit, total: progress.daysScheduled })}
            </ThemedText>
            <ThemedText style={styles.progressPct}>{progressPct}%</ThemedText>
          </View>
        </View>
      ) : null}
    </PressableScale>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md - 2,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  cardPressed: { opacity: 0.8 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
  challengeImage: { width: 42, height: 42, borderRadius: BorderRadius.full },
  headerContent: { flex: 1 },
  title: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20, color: Palette.white },
  description: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  actionPill: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.xs + 1,
  },
  actionPillText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.white },
  statePill: {
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
  },
  statePillText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: Spacing.sm },
  meta: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  metaGrow: { flex: 1 },
  progressBlock: { gap: Spacing.xs },
  progressPct: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.white },


  // ── Header ──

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

  // ── Status row ──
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

  // ── Progress ──

  // ── Stats ──

  // ── Goal ──

  // ── Creator ──

  // ── CTA ──
});
