import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { openLink } from '@/components/visiting/visit-picker';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useRemoveVisitPlace, useSaveVisitPlace, useVisitPlaces } from '@/hooks/use-visiting';
import { alertChangeNotSaved } from '@/lib/log-error';
import { mapsSearchUrl, PLACE_TYPES, type PlaceType, VISIT_PLACES_MAX, VISIT_TITLE_MAX } from '@/lib/visiting';

const IOS_HEADER = 44;
const PHONE_SHAPE = /^(?=(?:\D*\d){3})\+?[\d\s().-]{3,31}$/;

export default function VisitPlaceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  // The last fields sit where the keyboard and the Save bar come up.
  const showEnd = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 350);
  const bringFocused = useRef(false);
  const { id, type: askedType } = useLocalSearchParams<{ id?: string; type?: string }>();
  const { data: places = [] } = useVisitPlaces();
  const saveMutation = useSaveVisitPlace();
  const removeMutation = useRemoveVisitPlace();

  const existing = id ? places.find((p) => p.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<PlaceType>(
    existing?.type ?? (PLACE_TYPES.includes(askedType as PlaceType) ? (askedType as PlaceType) : 'hospital'),
  );
  const [address, setAddress] = useState(existing?.address ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [bring, setBring] = useState(existing?.bring ?? '');

  const full = !existing && places.length >= VISIT_PLACES_MAX;
  const phoneOk = phone.trim() === '' || PHONE_SHAPE.test(phone.trim());
  const canSave = name.trim().length > 0 && phoneOk && !full;

  function save() {
    saveMutation.mutate(
      {
        id: existing?.id,
        name: name.trim(),
        type,
        address: address.trim() || null,
        phone: phone.trim() || null,
        bring: bring.trim() || null,
      },
      { onSuccess: () => router.back(), onError: alertChangeNotSaved },
    );
  }

  function askRemove() {
    if (!existing) return;
    Alert.alert(t('visiting.places.removeAsk', { name: existing.name }), t('visiting.places.removeHint'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('kinship.remove'),
        style: 'destructive',
        onPress: () => removeMutation.mutate(existing.id, { onSuccess: () => router.back(), onError: alertChangeNotSaved }),
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: t(existing ? 'visiting.places.edit' : 'visiting.places.add') }} />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + IOS_HEADER}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {full ? <ThemedText style={styles.hint}>{t('visiting.places.full', { count: VISIT_PLACES_MAX })}</ThemedText> : null}
          {existing ? (
            <View style={styles.actions}>
              <Pressable
                style={styles.action}
                onPress={() => openLink(mapsSearchUrl(existing.address ? `${existing.name}, ${existing.address}` : existing.name))}
                accessibilityRole="button"
              >
                <ThemedText style={styles.actionText}>{t('visiting.places.directions')}</ThemedText>
              </Pressable>
              {existing.phone ? (
                <Pressable
                  style={styles.action}
                  onPress={() => openLink(`tel:${(existing.phone ?? '').replace(/[^\d+]/g, '')}`)}
                  accessibilityRole="button"
                >
                  <ThemedText style={styles.actionText}>{t('visiting.places.call')}</ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          <View style={styles.chips}>
            {PLACE_TYPES.map((value) => {
              const on = type === value;
              return (
                <Pressable
                  key={value}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => setType(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>{t(`visiting.placeTypes.${value}`)}</ThemedText>
                </Pressable>
              );
            })}
          </View>
          <ThemedInput
            label={t('visiting.places.name')}
            accessibilityLabel={t('visiting.places.name')}
            value={name}
            onChangeText={setName}
            maxLength={VISIT_TITLE_MAX}
            autoCapitalize="words"
          />
          <ThemedInput
            label={t('visiting.places.address')}
            accessibilityLabel={t('visiting.places.address')}
            value={address}
            onChangeText={setAddress}
            maxLength={200}
          />
          <ThemedInput
            label={t('visiting.places.phone')}
            accessibilityLabel={t('visiting.places.phone')}
            onFocus={showEnd}
            value={phone}
            onChangeText={setPhone}
            maxLength={32}
            keyboardType="phone-pad"
            error={phoneOk ? undefined : t('visiting.places.phoneInvalid')}
          />
          <ThemedInput
            label={t('visiting.places.bring')}
            accessibilityLabel={t('visiting.places.bring')}
            onFocus={() => {
              bringFocused.current = true;
              showEnd();
            }}
            onBlur={() => {
              bringFocused.current = false;
            }}
            onContentSizeChange={() => {
              if (bringFocused.current) scroll.current?.scrollToEnd({ animated: false });
            }}
            placeholder={t('visiting.places.bringPlaceholder')}
            value={bring}
            onChangeText={setBring}
            maxLength={300}
            multiline
          />
          {existing ? (
            <ThemedButton
              label={t('visiting.places.remove')}
              variant="ghost"
              onPress={askRemove}
              loading={removeMutation.isPending}
            />
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton
            label={t('adhkar.own.save')}
            onPress={save}
            disabled={!canSave}
            loading={saveMutation.isPending}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.primary,
  },
  actionText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: { backgroundColor: Palette.primary },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base300 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, backgroundColor: Palette.background },
});
