import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { HintedScrollView } from '@/components/more-below';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { formatMinutes } from '@/lib/format-duration';
import { asActs } from '@/lib/kindness';
import { flipInRtl } from '@/lib/rtl';
import { asRanges, rangeText } from '@/lib/surahs';
import { asVisits, VISIT_KINDS } from '@/lib/visiting';
import type { DailySummaryCategory } from '@/types/deed';

type DayMeta = { color: string; dayKey: string; msgKey: string };

function getDayMeta(pct: number | null): DayMeta {
  if (pct === null || pct === 0) {
    return { color: '#1E2C2C', dayKey: 'dashboard.dayNone', msgKey: 'dashboard.msgNone' };
  }
  // Same bands and words as the calendar's "How this works" legend.
  if (pct <= 25) {
    return { color: Palette.base400, dayKey: 'dashboard.heatmapLevelMinimal', msgKey: 'dashboard.msgLight' };
  }
  if (pct <= 50) {
    return { color: Palette.primaryShade4, dayKey: 'dashboard.heatmapLevelLow', msgKey: 'dashboard.msgSome' };
  }
  if (pct <= 75) {
    return { color: Palette.primaryShade3, dayKey: 'dashboard.heatmapLevelMid', msgKey: 'dashboard.msgModerate' };
  }
  return {
    color: Palette.primaryShade3,
    dayKey: 'dashboard.heatmapLevelHigh',
    msgKey: pct < 100 ? 'dashboard.msgModerate' : 'dashboard.msgStrong',
  };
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
  const { t, i18n } = useTranslation();

  function formatEntry(key: string, v: unknown): string {
    if (key === 'duration' && typeof v === 'number') return formatMinutes(t, v);
    if (key === 'pages' && typeof v === 'number') return t('dashboard.detailPages', { count: v });
    if (key === 'pages' && typeof v === 'string' && /^\d+-\d+$/.test(v)) {
      return t('dashboard.detailPagesRange', { range: v.replace('-', '–') });
    }
    if (key === 'kind' && typeof v === 'string') {
      return t(`questionnaire.learning.kinds.${v}`, { defaultValue: v });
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

  if (Array.isArray(value.contact_ids)) {
    return (
      <View style={styles.detailSection}>
        <View style={styles.detailRow}>
          <ThemedText style={styles.detailKey}>{t('kinship.reachedLabel')}</ThemedText>
          <ThemedText style={styles.detailVal}>{t('kinship.people', { count: Number(value.count) || 0 })}</ThemedText>
        </View>
      </View>
    );
  }

  if (Array.isArray(value.sets)) {
    return (
      <View style={styles.detailSection}>
        <View style={styles.prayerChips}>
          {(value.sets as string[]).map((key) => (
            <View key={key} style={styles.prayerChip}>
              <ThemedText style={styles.prayerChipText}>
                {t(`adhkar.sets.${key}`, { defaultValue: key.replaceAll('_', ' ') })}
              </ThemedText>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (Array.isArray(value.visits)) {
    const visits = asVisits(value);
    return (
      <View style={styles.detailSection}>
        {visits.length === 0 ? (
          <View style={styles.detailRow}>
            <ThemedText style={styles.detailKey}>{t('visiting.visited')}</ThemedText>
            <ThemedText style={styles.detailVal}>{t('alms.gaveNo')}</ThemedText>
          </View>
        ) : null}
        {VISIT_KINDS.filter((kind) => visits.some((v) => v.kind === kind)).map((kind) => (
          <View key={kind} style={styles.detailRow}>
            <ThemedText style={[styles.detailKey, styles.detailKeyAsIs]}>{t(`visiting.kinds.${kind}`)}</ThemedText>
            <ThemedText style={[styles.detailVal, styles.detailValLong]}>
              {visits
                .filter((v) => v.kind === kind)
                .map((v) => v.title ?? '')
                .filter(Boolean)
                .join(', ')}
            </ThemedText>
          </View>
        ))}
      </View>
    );
  }

  if (Array.isArray(value.new) && Array.isArray(value.revised)) {
    const parts = [
      { key: 'new', label: t('memorization.log.newTitle'), ranges: asRanges(value.new) },
      { key: 'revised', label: t('memorization.log.revisedTitle'), ranges: asRanges(value.revised) },
    ].filter((part) => part.ranges.length > 0);
    return (
      <View style={styles.detailSection}>
        {parts.length === 0 ? (
          <View style={styles.detailRow}>
            <ThemedText style={[styles.detailKey, styles.detailKeyAsIs]}>{t('goals.memorization')}</ThemedText>
            <ThemedText style={styles.detailVal}>{t('kindness.noneShort')}</ThemedText>
          </View>
        ) : (
          parts.map((part) => (
            <View key={part.key} style={styles.detailSection}>
              <ThemedText style={[styles.detailKey, styles.detailKeyAsIs]}>{part.label}</ThemedText>
              <View style={styles.prayerChips}>
                {part.ranges.map((range) => (
                  <View key={`${range.surah}:${range.from}`} style={styles.prayerChip}>
                    <ThemedText style={styles.prayerChipText}>{rangeText(range, i18n.language)}</ThemedText>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </View>
    );
  }

  if (Array.isArray(value.acts)) {
    const acts = asActs(value.acts);
    return (
      <View style={styles.detailSection}>
        {acts.length === 0 ? (
          <View style={styles.detailRow}>
            <ThemedText style={[styles.detailKey, styles.detailKeyAsIs]}>{t('goals.kindness')}</ThemedText>
            <ThemedText style={styles.detailVal}>{t('kindness.noneShort')}</ThemedText>
          </View>
        ) : (
          <View style={styles.prayerChips}>
            {acts.map((act) => (
              <View key={act} style={styles.prayerChip}>
                <ThemedText style={styles.prayerChipText}>{t(`kindness.acts.${act}`)}</ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  }

  if (typeof value.gave === 'boolean') {
    const kinds = Array.isArray(value.kinds) ? (value.kinds as string[]) : [];
    return (
      <View style={styles.detailSection}>
        <View style={styles.detailRow}>
          <ThemedText style={styles.detailKey}>{t('alms.gaveLabel')}</ThemedText>
          <ThemedText style={styles.detailVal}>{t(value.gave ? 'alms.gaveYes' : 'alms.gaveNo')}</ThemedText>
        </View>
        {kinds.length > 0 && (
          <View style={styles.prayerChips}>
            {kinds.map((kind) => (
              <View key={kind} style={styles.prayerChip}>
                <ThemedText style={styles.prayerChipText}>{t(`alms.kinds.${kind}`, { defaultValue: kind })}</ThemedText>
              </View>
            ))}
          </View>
        )}
        {typeof value.amount === 'number' ? (
          <View style={styles.detailRow}>
            <ThemedText style={styles.detailKey}>{t('alms.amount')}</ThemedText>
            <ThemedText style={styles.detailVal}>{value.amount.toLocaleString(i18n.language)}</ThemedText>
          </View>
        ) : null}
      </View>
    );
  }

  if (typeof value.fasted === 'boolean') {
    return (
      <View style={styles.detailSection}>
        <View style={styles.detailRow}>
          <ThemedText style={styles.detailKey}>{t('questionnaire.fasting.fastedLabel')}</ThemedText>
          <ThemedText style={styles.detailVal}>
            {value.fasted ? t('questionnaire.fasting.yes') : t('questionnaire.fasting.no')}
          </ThemedText>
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

/** The sheet for one goal on one day: how it went, then what was logged. */
function SingleGoal({ item, isToday }: Readonly<{ item: DailySummaryCategory | undefined; isToday: boolean }>) {
  const { t } = useTranslation();
  if (!item?.was_expected && !item?.status) {
    return <ThemedText style={styles.scoreCount}>{t('dashboard.statusNotExpected')}</ThemedText>;
  }

  const pct = item.score === null ? 0 : Math.round(item.score * 100);
  let status = t(isToday ? 'dashboard.groupNotYet' : 'dashboard.statusMissed');
  if (item.status === 'exempt') status = t('dashboard.statusExempt');
  else if (item.status !== null) status = t('dashboard.groupLogged');
  const hasDetail = item.value !== null && Object.keys(item.value).length > 0;

  // A goal met a number of times a week or month has no set days: every log is a real one.
  if (!item.was_expected && item.target_snapshot?.frequency === 'count') {
    return (
      <>
        <ThemedText style={styles.scoreCount}>{t('dashboard.groupLogged')}</ThemedText>
        {hasDetail ? <LoggedDetail value={item.value!} /> : null}
      </>
    );
  }

  if (!item.was_expected) {
    return (
      <>
        <ThemedText style={styles.extraTitle}>{t('dashboard.extraDay')}</ThemedText>
        <ThemedText style={styles.scoreCount}>{t('dashboard.extraDayNote')}</ThemedText>
        {hasDetail ? <LoggedDetail value={item.value!} /> : null}
      </>
    );
  }

  return (
    <>
      {item.status === 'exempt' ? null : (
        <>
          <View style={styles.scoreRow}>
            <ThemedText style={styles.bigPct}>{pct}%</ThemedText>
            <ThemedText style={styles.scoreCount}>{status}</ThemedText>
          </View>
          <ProgressBar progress={pct} height={6} />
        </>
      )}
      {item.status === 'exempt' ? <ThemedText style={styles.scoreCount}>{status}</ThemedText> : null}
      {hasDetail ? <LoggedDetail value={item.value!} /> : null}
    </>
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
  note,
  items,
  onGoalPress,
}: Readonly<{
  title: string;
  note?: string;
  items: DailySummaryCategory[];
  onGoalPress?: (categoryId: string, categoryKey: string) => void;
}>) {
  if (items.length === 0) return null;
  return (
    <View>
      <ThemedText style={styles.groupTitle}>{title}</ThemedText>
      {note ? <ThemedText style={styles.groupNote}>{note}</ThemedText> : null}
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
  const countLog = (c: (typeof allRows)[number]) =>
    !c.was_expected && c.status !== null && c.target_snapshot?.frequency === 'count';
  const dueLogged = allRows.filter((c) => c.was_expected && c.status !== null);
  const loggedRows = allRows.filter((c) => (c.was_expected && c.status !== null) || countLog(c));
  const openRows = allRows.filter((c) => c.was_expected && c.status === null);
  // Set up, but this is not one of its days: shown apart, since it leaves the day's score alone.
  const offRows = allRows.filter((c) => !c.was_expected && !countLog(c) && c.set_up !== false && !c.flexible);

  const nothingDue = dueLogged.length + openRows.length === 0;

  // The full list fills a sheet of fixed height, so it can show that more is below; one
  // goal's sheet is as tall as its content and has nothing to hint at.
  const Scroller = filterCategoryId ? ScrollView : HintedScrollView;

  const rows = filterCategoryId
    ? (data?.categories ?? []).filter(c => c.category.id === filterCategoryId)
    : allRows.filter((c) => c.was_expected || countLog(c));

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      maxHeight={filterCategoryId ? undefined : '88%'}
      dragHeader={
        <View style={styles.dragHeader}>
          <ThemedText style={styles.dateTitle}>{formattedDate}</ThemedText>
          {isToday ? <ThemedText style={styles.subtitle}>{t('dashboard.today')}</ThemedText> : null}
        </View>
      }
    >
      <Scroller showsVerticalScrollIndicator={false} bounces={false} {...(filterCategoryId ? {} : { surface: 'sheet' as const })}>
        <View style={styles.content}>

          {filterCategoryId ? (
            <View style={styles.scoreSection}>
              {isLoading ? (
                <ThemedText style={styles.loadingText}>{t('dashboard.loading')}</ThemedText>
              ) : (
                <SingleGoal item={rows[0]} isToday={isToday} />
              )}
            </View>
          ) : (
            <>
              <View style={styles.scoreSection}>
                {isLoading ? (
                  <ThemedText style={styles.loadingText}>{t('dashboard.loading')}</ThemedText>
                ) : nothingDue ? (
                  <ThemedText style={styles.scoreCount}>{t('dashboard.noActivityThisDay')}</ThemedText>
                ) : (
                  <>
                    <View style={styles.scoreRow}>
                      <ThemedText style={styles.bigPct}>{combinedPct ?? 0}%</ThemedText>
                      <ThemedText style={styles.scoreCount}>
                        {t('dashboard.goalsLogged', {
                          done: dueLogged.length,
                          total: dueLogged.length + openRows.length,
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
                  <GoalGroup
                    title={t('dashboard.groupNotDue')}
                    note={t('dashboard.groupNotDueNote')}
                    items={offRows}
                    onGoalPress={onGoalPress}
                  />
                </>
              )}
            </>
          )}

        </View>
      </Scroller>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  dragHeader: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.lg,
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
  extraTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  scoreCount: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  groupNote: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    marginBottom: Spacing.xs,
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
  detailSection: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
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
  detailValLong: { flexShrink: 1 },
  detailKeyAsIs: { textTransform: 'none' },
  loadingText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
});
