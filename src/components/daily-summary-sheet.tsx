import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { formatMinutes } from '@/lib/format-duration';
import { flipInRtl } from '@/lib/rtl';
import type { DailySummaryCategory, DeedStatus } from '@/types/deed';

type DayMeta = { color: string; dayKey: string; msgKey: string };

function getDayMeta(pct: number | null): DayMeta {
  if (pct === null || pct === 0) {
    return { color: '#1E2C2C', dayKey: 'dashboard.dayNone', msgKey: 'dashboard.msgNone' };
  }
  if (pct <= 25) {
    return { color: Palette.base400, dayKey: 'dashboard.dayLight', msgKey: 'dashboard.msgLight' };
  }
  if (pct <= 50) {
    return { color: Palette.primaryShade4, dayKey: 'dashboard.dayModerate', msgKey: 'dashboard.msgSome' };
  }
  if (pct < 100) {
    return { color: Palette.primaryShade3, dayKey: 'dashboard.dayStrong', msgKey: 'dashboard.msgModerate' };
  }
  return { color: Palette.primaryShade3, dayKey: 'dashboard.dayStrong', msgKey: 'dashboard.msgStrong' };
}

function statusColor(status: DeedStatus | null, wasExpected: boolean): string {
  if (status === 'completed') return Palette.primary;
  if (status === 'exempt') return Palette.accent;
  if (wasExpected) return Palette.base600;
  return Palette.base700;
}

function StatusBadge({ status, wasExpected }: Readonly<{ status: DeedStatus | null; wasExpected: boolean }>) {
  const { t } = useTranslation();
  let label: string;
  if (status === 'completed') label = t('dashboard.statusCompleted');
  else if (status === 'exempt') label = t('dashboard.statusExempt');
  else if (wasExpected) label = t('dashboard.statusMissed');
  else label = t('dashboard.statusNotExpected');

  return (
    <View style={[styles.badge, { backgroundColor: statusColor(status, wasExpected) + '33' }]}>
      <ThemedText style={[styles.badgeText, { color: statusColor(status, wasExpected) }]}>
        {label}
      </ThemedText>
    </View>
  );
}

function formatDetailValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return v.toString();
  return '';
}


function LoggedDetail({ value }: Readonly<{ value: Record<string, unknown> }>) {
  const { t } = useTranslation();

  function formatEntry(key: string, v: unknown): string {
    if (key === 'duration' && typeof v === 'number') return formatMinutes(t, v);
    if (key === 'pages' && typeof v === 'number') return t('dashboard.detailPages', { count: v });
    if (key === 'pages' && typeof v === 'string' && /^\d+-\d+$/.test(v)) {
      return t('dashboard.detailPagesRange', { range: v.replace('-', '–') });
    }
    return formatDetailValue(v);
  }

  if (Array.isArray(value.prayers)) {
    return (
      <View style={styles.detailSection}>
        <View style={styles.prayerChips}>
          {(value.prayers as string[]).map((p) => (
            <View key={p} style={styles.prayerChip}>
              <ThemedText style={styles.prayerChipText}>
                {t(`questionnaire.prayers.${p}`, { defaultValue: p.replaceAll('_', ' ') })}
              </ThemedText>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (typeof value.attended === 'boolean') {
    const rituals = Array.isArray(value.rituals) ? (value.rituals as string[]) : [];
    return (
      <View style={styles.detailSection}>
        <View style={styles.detailRow}>
          <ThemedText style={styles.detailKey}>{t('questionnaire.jumaat.attendanceLabel')}</ThemedText>
          <ThemedText style={styles.detailVal}>
            {value.attended ? t('questionnaire.jumaat.yes') : t('questionnaire.jumaat.no')}
          </ThemedText>
        </View>
        {rituals.length > 0 && (
          <View style={styles.prayerChips}>
            {rituals.map((r) => (
              <View key={r} style={styles.prayerChip}>
                <ThemedText style={styles.prayerChipText}>
                  {t(`questionnaire.jumaat.${r}`, { defaultValue: r.replaceAll('_', ' ') })}
                </ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  const entries = Object.entries(value).filter(([, v]) => v !== null && v !== undefined);
  if (entries.length === 0) return null;

  return (
    <View style={styles.detailSection}>
      {entries.map(([k, v]) => (
        <View key={k} style={styles.detailRow}>
          <ThemedText style={styles.detailKey}>
            {t(`dashboard.detailLabels.${k}`, { defaultValue: k.replaceAll('_', ' ') })}
          </ThemedText>
          <ThemedText style={styles.detailVal}>{formatEntry(k, v)}</ThemedText>
        </View>
      ))}
    </View>
  );
}

function CategoryRow({
  item,
  onGoalPress,
}: Readonly<{
  item: DailySummaryCategory;
  onGoalPress?: (categoryId: string, categoryKey: string) => void;
}>) {
  const [expanded, setExpanded] = useState(false);
  const pct = item.score !== null ? Math.round(item.score * 100) : null;
  const hasDetail = item.value !== null && Object.keys(item.value).length > 0;

  return (
    <View style={styles.categoryRow}>
      <View style={styles.categoryRowTop}>
        <Pressable
          style={styles.categoryRowMain}
          onPress={() => setExpanded((e) => !e)}
          disabled={!hasDetail}
        >
          <ThemedText style={styles.categoryName} numberOfLines={1}>
            {item.category.name}
          </ThemedText>
          <StatusBadge status={item.status} wasExpected={item.was_expected} />
          {hasDetail && (
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={Palette.base500}
            />
          )}
        </Pressable>
        {onGoalPress && (
          <Pressable
            onPress={() => onGoalPress(item.category.id, item.category.key)}
            hitSlop={8}
          >
            <Ionicons name="arrow-forward-circle-outline" size={22} color={Palette.base400} />
          </Pressable>
        )}
      </View>

      {pct !== null && item.was_expected && (
        <View style={styles.categoryRowBottom}>
          <View style={styles.barWrap}>
            <ProgressBar progress={pct} height={3} />
          </View>
          <ThemedText style={styles.pctText}>{pct}%</ThemedText>
        </View>
      )}

      {expanded && hasDetail && <LoggedDetail value={item.value!} />}
    </View>
  );
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** One line for a logged goal: what was done, in the fewest words. */
function useLoggedSummary() {
  const { t } = useTranslation();
  return (item: DailySummaryCategory): string => {
    if (item.status === 'exempt') return t('dashboard.statusExempt');
    const value = item.value ?? {};
    if (typeof value.duration === 'number') return formatMinutes(t, value.duration);
    if (typeof value.pages === 'number') return t('dashboard.detailPages', { count: value.pages });
    if (typeof value.pages === 'string' && /^\d+-\d+$/.test(value.pages)) {
      return t('dashboard.detailPagesRange', { range: value.pages.replace('-', '–') });
    }
    if (typeof value.attended === 'boolean') {
      return value.attended ? t('questionnaire.jumaat.yes') : t('questionnaire.jumaat.no');
    }
    return item.score === null ? '' : `${Math.round(item.score * 100)}%`;
  };
}

function GoalRow({
  item,
  onPress,
}: Readonly<{ item: DailySummaryCategory; onPress?: () => void }>) {
  const { t } = useTranslation();
  const summarise = useLoggedSummary();
  const logged = item.status !== null;
  return (
    <Pressable
      style={({ pressed }) => [styles.goalRow, pressed && styles.goalRowPressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <View style={[styles.goalMark, logged && styles.goalMarkLogged]}>
        {logged ? <Ionicons name="checkmark" size={14} color={Palette.white} /> : null}
      </View>
      <ThemedText style={styles.goalName} numberOfLines={1}>
        {t(`goals.${item.category.key}`, { defaultValue: item.category.name })}
      </ThemedText>
      {logged ? <ThemedText style={styles.goalValue}>{summarise(item)}</ThemedText> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={Palette.base600} style={flipInRtl} /> : null}
    </Pressable>
  );
}

function GoalGroup({
  title,
  items,
  onGoalPress,
}: Readonly<{
  title: string;
  items: DailySummaryCategory[];
  onGoalPress?: (categoryId: string, categoryKey: string) => void;
}>) {
  if (items.length === 0) return null;
  return (
    <View>
      <ThemedText style={styles.groupTitle}>{title}</ThemedText>
      {items.map((item, i) => (
        <View key={item.category.id}>
          {i > 0 ? <View style={styles.goalDivider} /> : null}
          <GoalRow
            item={item}
            onPress={onGoalPress ? () => onGoalPress(item.category.id, item.category.key) : undefined}
          />
        </View>
      ))}
    </View>
  );
}

export function DailySummarySheet({
  visible,
  onClose,
  date,
  filterCategoryId,
  onGoalPress,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  date: string | null;
  filterCategoryId?: string;
  onGoalPress?: (categoryId: string, categoryKey: string) => void;
}>) {
  const { t, i18n } = useTranslation();
  const { data, isLoading } = useDailySummary(date);

  const combinedPct = data?.combined_score !== null && data?.combined_score !== undefined
    ? Math.round(data.combined_score * 100)
    : null;

  const dayMeta = getDayMeta(combinedPct);

  const formattedDate = date
    ? new Intl.DateTimeFormat(i18n.language, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(date + 'T00:00:00'))
    : '';

  const isToday = date === todayKey();
  const allRows = data?.categories ?? [];
  const loggedRows = allRows.filter((c) => c.was_expected && c.status !== null);
  const openRows = allRows.filter((c) => c.was_expected && c.status === null);

  const rows = filterCategoryId
    ? (data?.categories ?? []).filter(c => c.category.id === filterCategoryId)
    : (data?.categories ?? []).filter(c => c.was_expected);

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="88%">
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        <View style={styles.content}>

          {filterCategoryId ? (
            <>
              <ThemedText style={styles.dateText}>{formattedDate}</ThemedText>
              {isLoading ? (
                <ThemedText style={styles.loadingText}>{t('dashboard.loading')}</ThemedText>
              ) : (
                rows.map(item => <CategoryRow key={item.category.id} item={item} />)
              )}
            </>
          ) : (
            <>
              <View style={styles.scoreSection}>
                <View>
                  <ThemedText style={styles.dateTitle}>{formattedDate}</ThemedText>
                  {isToday ? <ThemedText style={styles.subtitle}>{t('dashboard.today')}</ThemedText> : null}
                </View>
                {isLoading ? (
                  <ThemedText style={styles.loadingText}>{t('dashboard.loading')}</ThemedText>
                ) : (
                  <>
                    <View style={styles.scoreRow}>
                      <ThemedText style={styles.bigPct}>{combinedPct ?? 0}%</ThemedText>
                      <ThemedText style={styles.scoreCount}>
                        {t('dashboard.goalsLogged', {
                          done: loggedRows.length,
                          total: loggedRows.length + openRows.length,
                        })}
                      </ThemedText>
                    </View>
                    <ProgressBar progress={combinedPct ?? 0} height={6} />
                    <View style={styles.dayLabelRow}>
                      <View style={[styles.dot, { backgroundColor: Palette.accent }]} />
                      <ThemedText style={styles.dayLabelText}>{t(dayMeta.dayKey)}</ThemedText>
                    </View>
                  </>
                )}
              </View>

              {!isLoading && (
                <>
                  <GoalGroup title={t('dashboard.groupLogged')} items={loggedRows} onGoalPress={onGoalPress} />
                  <GoalGroup
                    title={t(isToday ? 'dashboard.groupNotYet' : 'dashboard.statusMissed')}
                    items={openRows}
                    onGoalPress={onGoalPress}
                  />
                </>
              )}
            </>
          )}

          {filterCategoryId ? (
            <Pressable style={styles.gotItButton} onPress={onClose}>
              <ThemedText style={styles.gotItText}>{t('dashboard.gotIt')}</ThemedText>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.lg,
  },
  dateText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  dateTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    marginTop: 2,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.md,
  },
  scoreCount: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  groupTitle: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 14,
  },
  goalRowPressed: {
    opacity: 0.6,
  },
  goalMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalMarkLogged: {
    borderWidth: 0,
    backgroundColor: Palette.primary,
  },
  goalName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  goalValue: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  goalDivider: {
    height: 1,
    backgroundColor: Palette.secondaryTint,
  },
  scoreSection: {
    gap: Spacing.sm,
  },
  bigPct: {
    fontFamily: Fonts.bold,
    fontSize: 48,
    color: Palette.white,
    lineHeight: 52,
  },
  dayLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dayLabelText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  gotItButton: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  gotItText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  categoryRow: {
    gap: 6,
  },
  categoryRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  categoryRowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  barWrap: {
    flex: 1,
  },
  pctText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    width: 32,
    textAlign: 'right',
  },
  detailSection: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: 2,
  },
  prayerChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  prayerChip: {
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  prayerChipText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base300,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  detailKey: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textTransform: 'capitalize',
  },
  detailVal: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  badge: {
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  badgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xxs,
  },
  loadingText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
});
