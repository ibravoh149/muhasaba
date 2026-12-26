import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useKinContacts } from '@/hooks/use-kinship';
import { useVisitPlaces, type VisitPlace } from '@/hooks/use-visiting';
import { flipInRtl } from '@/lib/rtl';
import { mapsSearchUrl, PLACES_FOR, type Visit, VISIT_KINDS, VISIT_PLACES_MAX, VISIT_TITLE_MAX,type VisitKind } from '@/lib/visiting';

const SHOWN_MAX = 8;

// `saved` is the saved person's or place's own name when the typed one only matches it.
export type VisitDraft = {
  kind: VisitKind;
  contact_id: string | null;
  place_id: string | null;
  title: string;
  saved?: string;
};

export const EMPTY_VISIT: VisitDraft = { kind: 'person', contact_id: null, place_id: null, title: '' };

export function draftToVisit(draft: VisitDraft): Visit | null {
  const title = draft.saved ?? draft.title.trim();
  return title ? { kind: draft.kind, contact_id: draft.contact_id, place_id: draft.place_id, title } : null;
}

export function openLink(url: string) {
  void Linking.openURL(url).catch(() => {});
}

/** A saved place with the ways to get there, and what to take along. */
export function PlaceCard({ place, onEdit }: Readonly<{ place: VisitPlace; onEdit: () => void }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <ThemedText style={styles.tag}>{t(`visiting.placeTypes.${place.type}`)}</ThemedText>
      <ThemedText style={styles.placeName}>{place.name}</ThemedText>
      {place.address ? <ThemedText style={styles.muted}>{place.address}</ThemedText> : null}
      <View style={styles.actions}>
        <Pressable
          style={styles.action}
          onPress={() => openLink(mapsSearchUrl(place.address ? `${place.name}, ${place.address}` : place.name))}
          accessibilityRole="button"
        >
          <ThemedText style={styles.actionText} numberOfLines={1}>
            {t('visiting.places.directions')}
          </ThemedText>
        </Pressable>
        {place.phone ? (
          <Pressable
            style={styles.action}
            onPress={() => openLink(`tel:${(place.phone ?? '').replace(/[^\d+]/g, '')}`)}
            accessibilityRole="button"
          >
            <ThemedText style={styles.actionText} numberOfLines={1}>
              {t('visiting.places.call')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      {place.bring ? (
        <View style={styles.bring}>
          <ThemedText style={styles.tag}>{t('visiting.places.bring')}</ThemedText>
          <ThemedText style={styles.bringText}>{place.bring}</ThemedText>
        </View>
      ) : null}
      <Pressable onPress={onEdit} hitSlop={8} accessibilityRole="button" style={styles.editLink}>
        <ThemedText style={styles.link}>{t('visiting.places.edit')}</ThemedText>
      </Pressable>
    </View>
  );
}

/** Who or where a visit is: a kind, then a saved person or place, or a typed name. */
export function VisitPicker({
  value,
  onChange,
  taken,
}: Readonly<{ value: VisitDraft; onChange: (next: VisitDraft) => void; taken?: ReadonlySet<string> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: contacts = [] } = useKinContacts();
  const { data: places = [] } = useVisitPlaces();

  const person = value.kind === 'person';
  // The name in the box narrows the list whether it was typed or picked, so the one picked stays in view.
  const typed = value.title.trim().toLowerCase();
  const fitting = places.filter((p) => PLACES_FOR[value.kind].includes(p.type));
  const chosenPlace = value.place_id ? places.find((p) => p.id === value.place_id) : undefined;
  const options = (person ? contacts : fitting)
    .filter((o) => !taken?.has(`${person ? 'c' : 'p'}:${o.id}`))
    .filter((o) => !typed || o.name.toLowerCase().includes(typed))
    .slice(0, SHOWN_MAX);
  const nearType = PLACES_FOR[value.kind][0];

  function pick(id: string, name: string) {
    const on = (person ? value.contact_id : value.place_id) === id;
    onChange({
      kind: value.kind,
      contact_id: person && !on ? id : null,
      place_id: !person && !on ? id : null,
      title: on ? '' : name,
    });
  }

  const editPlace = (id?: string) =>
    router.push({ pathname: '/(screens)/visit-place', params: id ? { id } : { type: nearType ?? 'other' } });

  return (
    <View style={styles.root}>
      <ThemedText style={styles.label}>{t('visiting.pick.whoOrWhere')}</ThemedText>
      <View style={styles.chips}>
        {VISIT_KINDS.map((kind) => {
          const on = value.kind === kind;
          return (
            <Pressable
              key={kind}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => onChange({ ...EMPTY_VISIT, kind })}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>{t(`visiting.kinds.${kind}`)}</ThemedText>
            </Pressable>
          );
        })}
      </View>

      <ThemedInput
        accessibilityLabel={t(person ? 'visiting.pick.personName' : 'visiting.pick.placeName')}
        placeholder={t(person ? 'visiting.pick.personName' : 'visiting.pick.placeName')}
        value={value.title}
        onChangeText={(title) => {
          // A typed name that is a saved person's or place's is that person or place.
          const known = (person ? contacts : fitting).find((o) => o.name.trim().toLowerCase() === title.trim().toLowerCase());
          onChange({
            kind: value.kind,
            contact_id: person && known ? known.id : null,
            place_id: !person && known ? known.id : null,
            title,
            saved: known?.name,
          });
        }}
        maxLength={VISIT_TITLE_MAX}
        autoCapitalize="words"
      />

      {options.length > 0 || !person ? (
        <View style={styles.chips}>
          {options.map((option) => {
            const on = (person ? value.contact_id : value.place_id) === option.id;
            return (
              <Pressable
                key={option.id}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => pick(option.id, option.name)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <ThemedText style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
                  {option.name}
                </ThemedText>
              </Pressable>
            );
          })}
          {!person && places.length < VISIT_PLACES_MAX ? (
            <Pressable style={styles.chip} onPress={() => editPlace()} accessibilityRole="button">
              <ThemedText style={styles.chipNew}>{t('visiting.pick.savePlace')}</ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {chosenPlace ? <PlaceCard place={chosenPlace} onEdit={() => editPlace(chosenPlace.id)} /> : null}

      {nearType && nearType !== 'other' ? (
        <Pressable
          style={styles.row}
          onPress={() => openLink(mapsSearchUrl(t(`visiting.near.${nearType}`)))}
          accessibilityRole="link"
        >
          <View style={styles.rowMain}>
            <ThemedText style={styles.rowTitle}>{t('visiting.pick.findNear')}</ThemedText>
            <ThemedText style={styles.muted}>{t('visiting.pick.findNearHint')}</ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.sm },
  label: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    maxWidth: '100%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: { backgroundColor: Palette.primary },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base300 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
  chipNew: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
    alignItems: 'center',
  },
  tag: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.primaryShade3,
  },
  placeName: { fontFamily: Fonts.bold, fontSize: FontSizes.md, color: Palette.white, textAlign: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  actions: { flexDirection: 'row', gap: Spacing.sm, alignSelf: 'stretch', marginTop: Spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.primary,
  },
  actionText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  bring: { alignSelf: 'stretch', gap: 2, marginTop: Spacing.sm },
  bringText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, lineHeight: 20, color: Palette.base300 },
  editLink: { marginTop: Spacing.xs },
  link: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.base700,
  },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
});
