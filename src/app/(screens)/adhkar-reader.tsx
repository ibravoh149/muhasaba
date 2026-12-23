import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { PressableScale, SkeletonList } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { type AdhkarItem, useAdhkar } from '@/hooks/use-adhkar';
import { useAdhkarGoal, useMarkSetDone } from '@/hooks/use-adhkar-log';
import { useToday } from '@/hooks/use-today';
import { ADHKAR_ICONS, type AdhkarSetKey, OWN_SET } from '@/lib/adhkar';
import { finishedCount, saidCounts, saveSaidCounts } from '@/lib/adhkar-progress';
import { doneFeedback, tapFeedback } from '@/lib/device-extras';
import { alertLogNotSaved } from '@/lib/log-error';
import { flipInRtl } from '@/lib/rtl';

const RING = 132;
const STROKE = 8;
const RADIUS = (RING - STROKE) / 2;
const AROUND = 2 * Math.PI * RADIUS;
// Long enough to see the ring close before the next dhikr slides in.
const NEXT_AFTER_MS = 450;
// Under this many letters a dhikr is shown larger, so a short one does not look lost.
const SHORT_TEXT = 60;

// The Quran font draws the small pause marks of a verse loose and out of place, so each
// mark, with the space it follows, is drawn in the body font instead.
const PAUSE_MARK = /( ?[\u06D6-\u06DC])/;

const TANWEEN_SIGN = /\u06ED|\u06E2(?!\s*\u0628)/g;

function ArabicText({ text, short, own }: Readonly<{ text: string; short: boolean; own: boolean }>) {
  // The user's own text may be in any language, so it keeps the body font and its own direction.
  if (own) return <ThemedText style={styles.ownText}>{text}</ThemedText>;
  return (
    <ThemedText style={[styles.arabic, short && styles.arabicShort]}>
      {text.replace(TANWEEN_SIGN, '').replaceAll(' \u06DD', '\u00A0\u06DD').split(PAUSE_MARK).map((part, index) =>
        index % 2 === 1 ? (
           
          <ThemedText key={index} style={styles.pauseMark}>
            {part}
          </ThemedText>
        ) : (
          part
        ),
      )}
    </ThemedText>
  );
}

function CountRing({ said, count, onPress }: Readonly<{ said: number; count: number; onPress: () => void }>) {
  const { t } = useTranslation();
  const done = said >= count;
  const filled = Math.min(1, said / count);
  return (
    <PressableScale
      scaleTo={0.94}
      onPress={onPress}
      disabled={done}
      style={styles.ring}
      accessibilityRole="button"
      accessibilityLabel={t('adhkar.saidOf', { said, count })}
    >
      <Svg width={RING} height={RING} style={styles.ringSvg}>
        <Circle cx={RING / 2} cy={RING / 2} r={RADIUS} stroke={Palette.base700} strokeWidth={STROKE} fill={Palette.primaryShade1} />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={RADIUS}
          stroke={done ? Palette.primaryShade3 : Palette.accent}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={AROUND}
          strokeDashoffset={AROUND * (1 - filled)}
          fill="none"
          rotation={-90}
          origin={`${RING / 2}, ${RING / 2}`}
        />
      </Svg>
      {done ? (
        <Ionicons name="checkmark" size={44} color={Palette.primaryShade3} />
      ) : (
        <>
          <ThemedText style={styles.ringCount}>{said}</ThemedText>
          <ThemedText style={styles.ringOf}>{t('adhkar.ofCount', { count })}</ThemedText>
        </>
      )}
    </PressableScale>
  );
}

function Finished({
  set,
  tracked,
  onAgain,
  onClose,
}: Readonly<{ set: string; tracked: boolean; onAgain: () => void; onClose: () => void }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.finished}>
      <View style={styles.finishedIcon}>
        <MaterialCommunityIcons
          name={(ADHKAR_ICONS[set as AdhkarSetKey] ?? 'star-crescent') as never}
          size={40}
          color={Palette.accent}
        />
      </View>
      <ThemedText style={styles.finishedTitle}>
        {set === OWN_SET
          ? t('adhkar.completeOwn')
          : t('adhkar.complete', { set: t(`adhkar.sets.${set}`, { defaultValue: '' }) })}
      </ThemedText>
      <ThemedText style={styles.finishedText}>
        {t(tracked ? 'adhkar.completeLogged' : 'adhkar.completeDua')}
      </ThemedText>
      <ThemedButton label={t('adhkar.done')} onPress={onClose} fullWidth />
      <ThemedButton label={t('adhkar.readAgain')} variant="secondary" onPress={onAgain} fullWidth />
    </View>
  );
}

function Reading({ set, items }: Readonly<{ set: string; items: AdhkarItem[] }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, retryRestore } = useAuth();
  const today = useToday();
  const goal = useAdhkarGoal();
  const markDone = useMarkSetDone(goal);

  const [said, setSaid] = useState(() => saidCounts(user?.id, today, set));
  const firstOpen = (counts: Record<string, number>) => items.findIndex((i) => (counts[i.id] ?? 0) < i.count);
  const [index, setIndex] = useState(() => Math.max(0, firstOpen(said)));
  const [tracked, setTracked] = useState(false);
  const next = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(next.current ?? undefined), []);

  const allDone = finishedCount(said, items) === items.length;
  // The user's own list can shrink while this screen is open underneath the manage screen.
  const item = items[Math.min(index, items.length - 1)];
  const count = Math.min(said[item.id] ?? 0, item.count);

  function finish() {
    markDone(set, today)
      .then((logged) => {
        setTracked(logged);
        // A first ever log moves Home out of its welcome state.
        if (logged && !user?.has_activity) retryRestore();
      })
      .catch(alertLogNotSaved);
  }

  function say() {
    const counts = { ...said, [item.id]: count + 1 };
    setSaid(counts);
    saveSaidCounts(user?.id, today, set, counts);
    if (count + 1 < item.count) {
      tapFeedback();
      return;
    }
    doneFeedback();
    if (finishedCount(counts, items) === items.length) {
      finish();
      return;
    }
    next.current = setTimeout(() => setIndex(firstOpen(counts)), NEXT_AFTER_MS);
  }

  function readAgain() {
    setSaid({});
    saveSaidCounts(user?.id, today, set, {});
    setIndex(0);
  }

  function step(by: number) {
    clearTimeout(next.current ?? undefined);
    setIndex((i) => Math.min(items.length - 1, Math.max(0, i + by)));
  }

  if (allDone) {
    return <Finished set={set} tracked={tracked} onAgain={readAgain} onClose={() => router.back()} />;
  }

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <ProgressBar
          progress={(finishedCount(said, items) / items.length) * 100}
          height={4}
          fillColor={Palette.primaryShade3}
        />
        <ThemedText style={styles.position}>
          {t('adhkar.position', { index: Math.min(index, items.length - 1) + 1, total: items.length })}
        </ThemedText>
      </View>

      <ScrollView
        key={item.id}
        style={styles.flex}
        contentContainerStyle={styles.text}
        showsVerticalScrollIndicator={false}
      >
        {item.note ? <ThemedText style={styles.note}>{item.note}</ThemedText> : null}
        <ArabicText text={item.arabic} short={item.arabic.length < SHORT_TEXT} own={set === OWN_SET} />
        {item.translation ? <ThemedText style={styles.translation}>{item.translation}</ThemedText> : null}
        {item.source ? <ThemedText style={styles.source}>{item.source}</ThemedText> : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.md }]}>
        <Pressable
          style={[styles.stepButton, index === 0 && styles.stepOff]}
          onPress={() => step(-1)}
          disabled={index === 0}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('adhkar.previous')}
        >
          <Ionicons name="chevron-back" size={22} color={Palette.white} style={flipInRtl} />
        </Pressable>
        <View style={styles.ringWrap}>
          <CountRing said={count} count={item.count} onPress={say} />
          <ThemedText style={[styles.tapHint, count >= item.count && styles.hidden]}>{t('adhkar.tapHint')}</ThemedText>
        </View>
        <Pressable
          style={[styles.stepButton, index === items.length - 1 && styles.stepOff]}
          onPress={() => step(1)}
          disabled={index === items.length - 1}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('adhkar.next')}
        >
          <Ionicons name="chevron-forward" size={22} color={Palette.white} style={flipInRtl} />
        </Pressable>
      </View>
    </View>
  );
}

function ManageButton() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/(screens)/my-adhkar')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('adhkar.own.manage')}
    >
      <Ionicons name="create-outline" size={22} color={Palette.white} />
    </Pressable>
  );
}

const renderManage = () => <ManageButton />;

export default function AdhkarReaderScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { set } = useLocalSearchParams<{ set: string }>();
  const { data, isPending, isError, refetch } = useAdhkar(i18n.language);

  const items = data?.sets.find((s) => s.key === set)?.items ?? [];

  let body = <SkeletonList rowHeight={140} />;
  if (isError) {
    body = (
      <View style={styles.notice}>
        <ThemedText style={styles.noticeText}>{t('adhkar.loadError')}</ThemedText>
        <ThemedButton label={t('common.retry')} variant="secondary" onPress={() => refetch()} />
      </View>
    );
  } else if (!isPending && items.length === 0) {
    body = (
      <View style={styles.notice}>
        <ThemedText style={styles.noticeText}>
          {t(set === OWN_SET ? 'adhkar.own.empty' : 'adhkar.nothingHere')}
        </ThemedText>
        {set === OWN_SET ? (
          <ThemedButton label={t('adhkar.own.add')} onPress={() => router.push('/(screens)/my-dhikr')} />
        ) : null}
      </View>
    );
  } else if (!isPending) {
    body = <Reading key={set} set={set} items={items} />;
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: t(`adhkar.sets.${set}`, { defaultValue: t('goals.adhkar') }),
          headerRight: set === OWN_SET ? renderManage : undefined,
        }}
      />
      <View style={styles.root}>{body}</View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  flex: { flex: 1 },
  top: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
    backgroundColor: Palette.background,
    zIndex: 1,
  },
  position: { fontFamily: Fonts.medium, fontSize: FontSizes.xs, color: Palette.base400, textAlign: 'center' },
  text: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg, gap: Spacing.md },
  arabic: {
    fontFamily: 'AmiriQuran',
    fontSize: 28,
    lineHeight: 60,
    color: Palette.white,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  translation: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    lineHeight: 24,
    color: Palette.base300,
    textAlign: 'center',
  },
  note: {
    alignSelf: 'center',
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    lineHeight: 24,
    color: Palette.primaryShade3,
    textAlign: 'center',
    backgroundColor: Palette.base800,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    overflow: 'hidden',
  },
  source: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base500, textAlign: 'center' },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.base700,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: { opacity: 0.4 },
  hidden: { opacity: 0 },
  arabicShort: { fontSize: 40, lineHeight: 84 },
  ownText: { fontFamily: Fonts.medium, fontSize: 26, lineHeight: 42, color: Palette.white, textAlign: 'center' },
  pauseMark: { fontFamily: Fonts.regular, fontSize: 26, color: Palette.base200 },
  ringWrap: { alignItems: 'center', gap: Spacing.xs },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute' },
  ringCount: { fontFamily: Fonts.bold, fontSize: 40, lineHeight: 46, color: Palette.white },
  ringOf: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  tapHint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base500 },
  finished: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  finishedIcon: {
    width: 88,
    height: 88,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishedTitle: { fontFamily: Fonts.bold, fontSize: FontSizes.xl, color: Palette.white, textAlign: 'center' },
  finishedText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  noticeText: { fontFamily: Fonts.regular, fontSize: FontSizes.md, color: Palette.base400, textAlign: 'center' },
});
