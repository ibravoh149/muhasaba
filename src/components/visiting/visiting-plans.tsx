import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useVisitPlaces, useVisitPlanDone, useVisitPlans } from '@/hooks/use-visiting';
import { initialOf } from '@/lib/kinship';
import { alertLogNotSaved } from '@/lib/log-error';
import { flipInRtl } from '@/lib/rtl';
import { dateOfKey, VISIT_PLACES_MAX } from '@/lib/visiting';

const dayText = (key: string, language: string) =>
  dateOfKey(key).toLocaleDateString(language, { weekday: 'short', month: 'short', day: 'numeric' });

/**
 * The way in to the planned visits and the saved places, on the visiting goal page: two
 * rows that keep their height however long the lists get.
 */
export function VisitingPlans() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: plans = [] } = useVisitPlans();
  const { data: places = [] } = useVisitPlaces();
  const next = plans[0];

  const rows = [
    {
      key: 'plans',
      title: t('visiting.plans.title'),
      count: plans.length,
      late: !!next?.overdue,
      detail: !next
        ? t('visiting.plans.none')
        : next.overdue
          ? `${next.title} · ${t('visiting.plans.wasFor', { date: dayText(next.date, i18n.language) })}`
          : `${next.title} · ${dayText(next.date, i18n.language)}`,
      open: () => router.push('/(screens)/visit-plans'),
    },
    {
      key: 'places',
      title: t('visiting.places.title'),
      count: places.length,
      late: false,
      detail: places.length === 0 ? t('visiting.places.none') : places.map((place) => place.name).join(', '),
      open: () => router.push('/(screens)/visit-places'),
    },
  ];

  return (
    <View style={styles.card}>
      {rows.map((row, index) => (
        <Pressable
          key={row.key}
          style={[styles.entry, index > 0 && styles.itemBorder]}
          onPress={row.open}
          accessibilityRole="button"
        >
          <View style={styles.main}>
            <ThemedText style={styles.name}>{row.title}</ThemedText>
            <ThemedText style={[styles.muted, row.late && styles.overdue]} numberOfLines={1}>
              {row.detail}
            </ThemedText>
          </View>
          {row.count > 0 ? <ThemedText style={styles.count}>{row.count}</ThemedText> : null}
          <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
        </Pressable>
      ))}
    </View>
  );
}

/** Every planned visit, each with its tick. */
export function PlanList() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: plans = [] } = useVisitPlans();
  const done = useVisitPlanDone();
  const editPlan = (id?: string) => router.push({ pathname: '/(screens)/visit-plan', params: id ? { id } : {} });

  return (
    <>
      {plans.length === 0 ? (
        <ThemedText style={styles.empty}>{t('visiting.plans.empty')}</ThemedText>
      ) : (
        <View style={styles.card}>
          {plans.map((plan, index) => (
            <View key={plan.id} style={[styles.item, index > 0 && styles.itemBorder]}>
              <Pressable style={styles.head} onPress={() => editPlan(plan.id)} accessibilityRole="button">
                <View style={styles.avatar}>
                  <ThemedText style={styles.avatarText}>{initialOf(plan.title)}</ThemedText>
                </View>
                <View style={styles.main}>
                  <ThemedText style={styles.name} numberOfLines={1}>
                    {plan.title}
                  </ThemedText>
                  <ThemedText style={[styles.muted, plan.overdue && styles.overdue]} numberOfLines={1}>
                    {plan.overdue
                      ? t('visiting.plans.wasFor', { date: dayText(plan.date, i18n.language) })
                      : `${t(`visiting.kinds.${plan.kind}`)} · ${dayText(plan.date, i18n.language)}`}
                  </ThemedText>
                </View>
              </Pressable>
              <Pressable
                style={styles.tick}
                disabled={done.isPending}
                onPress={() =>
                  Alert.alert(t('visiting.plans.doneAsk', { name: plan.title }), t('visiting.plans.doneHint'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('visiting.plans.doneYes'),
                      onPress: () => done.mutate({ id: plan.id }, { onError: alertLogNotSaved }),
                    },
                  ])
                }
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('visiting.plans.markDone', { name: plan.title })}
              >
                <Ionicons name="checkmark" size={16} color={Palette.base500} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Pressable style={styles.add} onPress={() => editPlan()} accessibilityRole="button" hitSlop={6}>
        <ThemedText style={styles.addText}>{t('visiting.plans.addLink')}</ThemedText>
      </Pressable>
    </>
  );
}

/** Every saved place. */
export function PlaceList() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: places = [] } = useVisitPlaces();
  const editPlace = (id?: string) => router.push({ pathname: '/(screens)/visit-place', params: id ? { id } : {} });

  return (
    <>
      {places.length === 0 ? (
        <ThemedText style={styles.empty}>{t('visiting.places.empty')}</ThemedText>
      ) : (
        <View style={styles.card}>
          {places.map((place, index) => (
            <Pressable
              key={place.id}
              style={[styles.item, index > 0 && styles.itemBorder]}
              onPress={() => editPlace(place.id)}
              accessibilityRole="button"
            >
              <View style={styles.main}>
                <ThemedText style={styles.name} numberOfLines={1}>
                  {place.name}
                </ThemedText>
                <ThemedText style={styles.muted} numberOfLines={1}>
                  {[t(`visiting.placeTypes.${place.type}`), place.address].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
            </Pressable>
          ))}
        </View>
      )}
      {places.length < VISIT_PLACES_MAX ? (
        <Pressable style={styles.add} onPress={() => editPlace()} accessibilityRole="button" hitSlop={6}>
          <ThemedText style={styles.addText}>{t('visiting.places.addLink')}</ThemedText>
        </Pressable>
      ) : (
        <ThemedText style={styles.empty}>{t('visiting.places.full', { count: VISIT_PLACES_MAX })}</ThemedText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Palette.primaryShade1, borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm + 4 },
  count: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  empty: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, lineHeight: 20, color: Palette.base400, textAlign: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  overdue: { color: Palette.accent },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2, paddingVertical: Spacing.sm + 2 },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  head: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.bold, fontSize: FontSizes.sm, color: Palette.accent },
  main: { flex: 1, gap: 2 },
  name: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  tick: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: { alignSelf: 'center', paddingVertical: Spacing.xs },
  addText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
