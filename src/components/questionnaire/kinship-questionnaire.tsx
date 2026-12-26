import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';

import { KinFilter } from '@/components/kinship/kin-filter';
import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { type KinContact, useKinContacts, useKinGroups, useKinToday } from '@/hooks/use-kinship';
import { useToday } from '@/hooks/use-today';
import { mayHaveWhatsApp } from '@/lib/device-extras';
import { goalStartDay } from '@/lib/goal-start';
import {
  filterKin,
  initialOf,
  KIN_EXTRA_MAX,
  type KinGroupFilter,
  lastReachedText,
  whatsappDigits,
} from '@/lib/kinship';
import { alertLogNotSaved } from '@/lib/log-error';
import type { DailySummary, UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';

const SEARCH_FROM = 8;
// A long list is drawn a part at a time; search and the group chips reach the rest.
const SHOWN_FIRST = 30;
const SHOWN_MORE = 60;
const DIVIDER = 'rgba(255,255,255,0.07)';

function savedLog(summary: DailySummary | undefined, categoryId: string | undefined) {
  const entry = summary?.categories.find((c) => c.category.id === categoryId);
  const value = entry?.value as { contact_ids?: unknown; extra?: unknown } | null | undefined;
  if (!value) return null;
  return {
    ids: Array.isArray(value.contact_ids) ? (value.contact_ids as string[]) : [],
    extra: Math.max(0, Math.floor(Number(value.extra) || 0)),
  };
}

export function KinshipQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const today = useToday();
  const { data: contacts = [], isPending: loadingContacts } = useKinContacts();
  const { data: groups = [] } = useKinGroups();
  const { data: kinToday } = useKinToday();

  const target = Math.max(1, Math.floor(Number((config?.config as { target?: unknown } | undefined)?.target)) || 1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [extra, setExtra] = useState(0);
  const [noneSelected, setNoneSelected] = useState(false);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<KinGroupFilter>('all');
  const [shownMax, setShownMax] = useState(SHOWN_FIRST);
  const [phase, setPhase] = useState<Phase>('form');
  const [calling, setCalling] = useState<KinContact | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, '0'),
    String(selectedDate.getDate()).padStart(2, '0'),
  ].join('-');
  const isToday = dateKey === today;

  // The ticks follow what is saved for the day.
  const { data: summary, isSuccess } = useDailySummary(dateKey);
  const saved = isSuccess ? savedLog(summary, config?.category_id.id) : undefined;
  const savedKey = saved === undefined ? null : `${dateKey}:${saved ? `${saved.ids.join(',')}+${saved.extra}` : '-'}`;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (savedKey !== null && savedKey !== syncedKey) {
    setSyncedKey(savedKey);
    setSelected(new Set(saved?.ids ?? []));
    setExtra(saved?.extra ?? 0);
    setNoneSelected(!!saved && saved.ids.length === 0 && saved.extra === 0);
  }

  function save(ids: Set<string>, others: number, onSaved?: () => void) {
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: { contact_ids: [...ids], extra: others },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: ['kinship'] });
          if (!user?.has_activity) retryRestore();
          onSaved?.();
        },
        onError: alertLogNotSaved,
      },
    );
  }

  // Back from the dialler or WhatsApp: the phone cannot tell us how the call went, so ask.
  useEffect(() => {
    if (!calling) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const person = calling;
      setCalling(null);
      Alert.alert(t('kinship.didYouReach', { name: person.name }), undefined, [
        { text: t('kinship.notYet'), style: 'cancel' },
        {
          text: t('kinship.yesReached'),
          onPress: () => {
            const next = new Set(selected).add(person.id);
            setNoneSelected(false);
            setSelected(next);
            save(next, extra);
          },
        },
      ]);
    });
    return () => sub.remove();
  });

  // People may have been added or removed on another screen.
  useFocusEffect(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['kinship'] });
    }, [queryClient]),
  );

  function open(person: KinContact, url: string) {
    const failed = () => {
      setCalling(null);
      setTimeout(() => Alert.alert(t('kinship.cannotOpen')), 400);
    };
    setCalling(person);
    Linking.openURL(url).then((opened) => {
      if ((opened as unknown) === false) failed();
    }, failed);
  }

  async function reachOut(person: KinContact) {
    if (!person.phone) return;
    const dial = `tel:${person.phone.replace(/[^\d+]/g, '')}`;
    const whatsapp = whatsappDigits(person.phone);
    if (!whatsapp || !(await mayHaveWhatsApp())) {
      open(person, dial);
      return;
    }
    Alert.alert(person.name, t('kinship.howToReach'), [
      { text: t('kinship.phoneCall'), onPress: () => open(person, dial) },
      { text: 'WhatsApp', onPress: () => open(person, `https://wa.me/${whatsapp}`) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }

  function toggle(id: string) {
    setNoneSelected(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleNone() {
    setSelected(new Set());
    setExtra(0);
    setNoneSelected((prev) => !prev);
  }

  function changeExtra(by: number) {
    setNoneSelected(false);
    setExtra((n) => Math.min(Math.max(n + by, 0), KIN_EXTRA_MAX));
  }

  if (phase !== 'form') {
    const Confirmation = phase === 'success' ? SuccessConfirmation : ReflectionConfirmation;
    return (
      <Confirmation
        onUpdateAnother={() => router.replace('/(tabs)/goals')}
        onGoHome={() => router.replace('/(tabs)/')}
      />
    );
  }

  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const known = new Set(contacts.map((c) => c.id));
  const reachedCount = [...selected].filter((id) => known.has(id)).length + extra;
  const usedGroups = groups.filter((g) => contacts.some((c) => c.group_id === g.id));
  const hasUngrouped = contacts.some((c) => !c.group_id || !groupName.has(c.group_id));
  const chipStillThere =
    groupFilter === 'all' || (groupFilter === 'none' ? hasUngrouped : usedGroups.some((g) => g.id === groupFilter));
  const activeGroup = chipStillThere ? groupFilter : 'all';
  const query = search.trim() || activeGroup !== 'all';
  const suggestedIds = isToday && !query ? (kinToday?.suggested ?? []).map((c) => c.id) : [];
  const suggested = suggestedIds
    .map((id) => contacts.find((c) => c.id === id))
    .filter((c): c is KinContact => !!c);
  const others = filterKin(contacts, groups, search, activeGroup).filter((c) => !suggestedIds.includes(c.id));
  // Anyone ticked stays in view even past the part drawn so far.
  const shownOthers = others.filter((c, index) => index < shownMax || selected.has(c.id));
  const hidden = others.length - shownOthers.length;

  const row = (person: KinContact) => {
    const done = selected.has(person.id);
    const group = person.group_id ? groupName.get(person.group_id) : undefined;
    const last = lastReachedText(person.last_reached_on, today, t);
    return (
      <View key={person.id} style={styles.card}>
        <Pressable
          style={styles.cardMain}
          onPress={() => toggle(person.id)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={person.name}
        >
          <View style={[styles.tickBox, done && styles.tickBoxOn]}>
            {done ? <Ionicons name="checkmark" size={15} color={Palette.background} /> : null}
          </View>
          <View style={styles.avatar}>
            <ThemedText style={styles.avatarText}>{initialOf(person.name)}</ThemedText>
          </View>
          <View style={styles.cardText}>
            <ThemedText style={styles.cardName} numberOfLines={1}>
              {person.name}
            </ThemedText>
            <ThemedText style={styles.cardHint} numberOfLines={1}>
              {group ? `${group} · ${last}` : last}
            </ThemedText>
          </View>
        </Pressable>
        {person.phone ? (
          <Pressable
            style={styles.call}
            hitSlop={8}
            onPress={() => void reachOut(person)}
            accessibilityRole="button"
            accessibilityLabel={t('kinship.callName', { name: person.name })}
          >
            <Ionicons name="call" size={15} color={Palette.background} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const pill = (
    <View style={styles.pill}>
      <ThemedText style={styles.pillLabel} numberOfLines={2} accessibilityHint={t('kinship.othersHint')}>
        {t('kinship.others')}
      </ThemedText>
      <Pressable
        style={[styles.step, extra <= 0 && styles.stepOff]}
        disabled={extra <= 0}
        hitSlop={6}
        onPress={() => changeExtra(-1)}
        accessibilityRole="button"
        accessibilityLabel={t('kinship.fewer')}
      >
        <Ionicons name="remove" size={16} color={Palette.white} />
      </Pressable>
      <ThemedText style={styles.extraCount}>{extra}</ThemedText>
      <Pressable
        style={[styles.step, extra >= KIN_EXTRA_MAX && styles.stepOff]}
        disabled={extra >= KIN_EXTRA_MAX}
        hitSlop={6}
        onPress={() => changeExtra(1)}
        accessibilityRole="button"
        accessibilityLabel={t('kinship.more')}
      >
        <Ionicons name="add" size={16} color={Palette.white} />
      </Pressable>
      <View style={styles.pillDivider} />
      <Pressable
        style={styles.pillNone}
        hitSlop={8}
        onPress={toggleNone}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: noneSelected }}
        accessibilityLabel={t('kinship.nobody')}
        accessibilityHint={t('kinship.nobodyHint')}
      >
        <View style={[styles.smallBox, noneSelected && styles.tickBoxOn]}>
          {noneSelected ? <Ionicons name="checkmark" size={13} color={Palette.background} /> : null}
        </View>
        <ThemedText style={styles.pillNoneLabel}>{t('kinship.nobodyShort')}</ThemedText>
      </Pressable>
    </View>
  );

  const intro = (
    <View style={styles.sectionHeader}>
      <ThemedText style={styles.sectionTitle}>{t('kinship.logQuestion')}</ThemedText>
      <ThemedText style={styles.sectionSubtitle}>
        {t('kinship.progress', { reached: reachedCount, target })}
      </ThemedText>
    </View>
  );

  const filter =
    contacts.length >= SEARCH_FROM ? (
      <KinFilter
        query={search}
        onQuery={setSearch}
        group={activeGroup}
        onGroup={setGroupFilter}
        groups={usedGroups}
        showNone={hasUngrouped}
      />
    ) : undefined;

  return (
    <QuestionnaireShell
      isExempt={false}
      showExemption={false}
      onExemptChange={() => {}}
      onSubmit={() => save(selected, extra, () => setPhase(reachedCount >= target ? 'success' : 'reflection'))}
      isPending={isPending}
      canSubmit={noneSelected || reachedCount > 0}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
      intro={intro}
      stickyHeader={filter}
      aboveSave={pill}
    >
      <View style={styles.section}>
        {!loadingContacts && contacts.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText style={styles.emptyTitle}>{t('kinship.empty')}</ThemedText>
            <ThemedText style={styles.emptyText}>{t('kinship.emptyHint')}</ThemedText>
            <ThemedButton label={t('kinship.addPerson')} onPress={() => router.push('/(screens)/kin-contact')} />
          </View>
        ) : null}

        {suggested.length > 0 ? (
          <>
            <ThemedText style={styles.groupLabel}>{t('kinship.suggested')}</ThemedText>
            <View style={styles.list}>{suggested.map(row)}</View>
            {others.length > 0 ? <ThemedText style={styles.groupLabel}>{t('kinship.everyone')}</ThemedText> : null}
          </>
        ) : null}
        <View style={styles.list}>{shownOthers.map(row)}</View>
        {hidden > 0 ? (
          <ThemedButton
            label={t('kinship.showMore', { n: Math.min(hidden, SHOWN_MORE) })}
            variant="ghost"
            onPress={() => setShownMax((n) => n + SHOWN_MORE)}
          />
        ) : null}
        {query && others.length === 0 ? <ThemedText style={styles.emptyText}>{t('kinship.nobodyFound')}</ThemedText> : null}

        {contacts.length > 0 ? (
          <ThemedButton
            label={t('kinship.manage')}
            variant="ghost"
            onPress={() => router.push('/(screens)/kin-contacts')}
          />
        ) : null}
      </View>
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  sectionHeader: { gap: 4, marginBottom: Spacing.xs },
  sectionTitle: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  sectionSubtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  groupLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    marginTop: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  list: { gap: 0 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: DIVIDER,
  },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 9 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.accent },
  cardText: { flex: 1, gap: 1 },
  cardName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  cardHint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  call: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickBox: {
    width: 22,
    height: 22,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickBoxOn: { backgroundColor: Palette.accent, borderColor: Palette.accent },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 7,
    paddingStart: Spacing.md,
    paddingEnd: Spacing.sm + 4,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(63,163,158,0.35)',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  pillLabel: { flex: 1, fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, lineHeight: 18, color: Palette.white },
  pillDivider: { width: 1, height: 22, backgroundColor: Palette.base700, marginHorizontal: 2 },
  pillNone: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30 },
  pillNoneLabel: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.base300 },
  smallBox: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step: {
    width: 30,
    height: 30,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: { opacity: 0.35 },
  extraCount: {
    minWidth: 20,
    textAlign: 'center',
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg },
  emptyTitle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white, textAlign: 'center' },
  emptyText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
});
