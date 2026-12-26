import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { type AlmsRecipient, useAlmsRecipients } from '@/hooks/use-alms';
import { ALMS_RECIPIENTS_MAX } from '@/lib/alms';
import { initialOf } from '@/lib/kinship';
import { flipInRtl, ltr } from '@/lib/rtl';

function detail(place: AlmsRecipient, inPerson: string) {
  const parts = [place.bank, place.account_number ? ltr(place.account_number) : null].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : inPerson;
}

/**
 * The way in to the places the user gives to, on the alms giving goal page: one row that
 * keeps its height however long the list gets.
 */
export function AlmsPlaces({ onOpen }: Readonly<{ onOpen: () => void }>) {
  const { t } = useTranslation();
  const { data: places = [] } = useAlmsRecipients();
  return (
    <Pressable style={[styles.card, styles.entry]} onPress={onOpen} accessibilityRole="button">
      <View style={styles.main}>
        <ThemedText style={styles.name}>{t('alms.places.title')}</ThemedText>
        <ThemedText style={styles.muted} numberOfLines={1}>
          {places.length === 0 ? t('alms.places.none') : places.map((place) => place.name).join(', ')}
        </ThemedText>
      </View>
      {places.length > 0 ? <ThemedText style={styles.count}>{places.length}</ThemedText> : null}
      <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
    </Pressable>
  );
}

/** Every place the user gives to, each with its account to share and "I've given". */
export function AlmsPlaceList({ onGiven }: Readonly<{ onGiven: (recipientId: string) => void }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: places = [] } = useAlmsRecipients();

  const edit = (id?: string) => router.push({ pathname: '/(screens)/alms-recipient', params: id ? { id } : {} });

  return (
    <>
      {places.length === 0 ? <ThemedText style={styles.empty}>{t('alms.places.empty')}</ThemedText> : null}
      {places.length > 0 ? (
        <View style={styles.card}>
      {places.map((place, index) => (
        <View key={place.id} style={[styles.place, index > 0 && styles.placeBorder]}>
          <Pressable style={styles.head} onPress={() => edit(place.id)} accessibilityRole="button">
            <View style={styles.avatar}>
              <ThemedText style={styles.avatarText}>{initialOf(place.name)}</ThemedText>
            </View>
            <View style={styles.main}>
              <ThemedText style={styles.name} numberOfLines={1}>
                {place.name}
              </ThemedText>
              <ThemedText style={styles.muted} numberOfLines={1}>
                {detail(place, t('alms.places.inPerson'))}
              </ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
          </Pressable>
          <View style={styles.actions}>
            {place.account_number ? (
              <Pressable
                style={[styles.action, styles.actionOutline]}
                onPress={() => void Share.share({ message: place.account_number ?? '' }).catch(() => {})}
                accessibilityRole="button"
              >
                <ThemedText style={styles.actionOutlineText} numberOfLines={1}>
                  {t('alms.places.shareNumber')}
                </ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              style={[styles.action, styles.actionFill]}
              onPress={() => onGiven(place.id)}
              accessibilityRole="button"
            >
              <ThemedText style={styles.actionFillText} numberOfLines={1}>
                {t('alms.places.given')}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      ))}
        </View>
      ) : null}
      {places.length < ALMS_RECIPIENTS_MAX ? (
        <Pressable style={styles.add} onPress={() => edit()} accessibilityRole="button" hitSlop={6}>
          <ThemedText style={styles.addText}>{t('alms.places.addLink')}</ThemedText>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Palette.primaryShade1, borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm + 4 },
  count: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  empty: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, lineHeight: 20, color: Palette.base400, textAlign: 'center' },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  place: { gap: Spacing.sm, paddingVertical: Spacing.sm + 2 },
  placeBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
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
  actions: { flexDirection: 'row', gap: Spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  actionOutline: { borderWidth: 1, borderColor: Palette.primary },
  actionOutlineText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  actionFill: { backgroundColor: Palette.primary },
  actionFillText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.white },
  add: { alignSelf: 'center', paddingVertical: Spacing.xs },
  addText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
