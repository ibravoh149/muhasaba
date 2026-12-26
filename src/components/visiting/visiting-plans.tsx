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

/** The visits planned ahead and the saved places, on the visiting goal page. */
export function VisitingPlans() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: plans = [] } = useVisitPlans();
  const { data: places = [] } = useVisitPlaces();
  const done = useVisitPlanDone();

  const day = (key: string) =>
    dateOfKey(key).toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' });
  const editPlan = (id?: string) => router.push({ pathname: '/(screens)/visit-plan', params: id ? { id } : {} });
  const editPlace = (id?: string) => router.push({ pathname: '/(screens)/visit-place', params: id ? { id } : {} });

  return (
    <>
      <View style={styles.card}>
        <ThemedText style={styles.tag}>{t('visiting.plans.title')}</ThemedText>
        {plans.length === 0 ? <ThemedText style={styles.muted}>{t('visiting.plans.empty')}</ThemedText> : null}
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
                    ? t('visiting.plans.wasFor', { date: day(plan.date) })
                    : `${t(`visiting.kinds.${plan.kind}`)} · ${day(plan.date)}`}
                </ThemedText>
              </View>
            </Pressable>
            <Pressable
              style={styles.tick}
              disabled={done.isPending}
              onPress={() =>
                Alert.alert(t('visiting.plans.doneAsk', { name: plan.title }), t('visiting.plans.doneHint'), [
                  { text: t('common.cancel'), style: 'cancel' },
                  { text: t('visiting.plans.doneYes'), onPress: () => done.mutate(plan.id, { onError: alertLogNotSaved }) },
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
        <Pressable style={styles.add} onPress={() => editPlan()} accessibilityRole="button" hitSlop={6}>
          <ThemedText style={styles.addText}>{t('visiting.plans.addLink')}</ThemedText>
        </Pressable>
      </View>

      <View style={styles.card}>
        <ThemedText style={styles.tag}>{t('visiting.places.title')}</ThemedText>
        {places.length === 0 ? <ThemedText style={styles.muted}>{t('visiting.places.empty')}</ThemedText> : null}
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
        {places.length < VISIT_PLACES_MAX ? (
          <Pressable style={styles.add} onPress={() => editPlace()} accessibilityRole="button" hitSlop={6}>
            <ThemedText style={styles.addText}>{t('visiting.places.addLink')}</ThemedText>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Palette.primaryShade1, borderRadius: BorderRadius.xl, padding: Spacing.md, gap: Spacing.sm },
  tag: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.primaryShade3,
  },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  overdue: { color: Palette.accent },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2, paddingTop: Spacing.xs },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700, paddingTop: Spacing.sm + 2 },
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
