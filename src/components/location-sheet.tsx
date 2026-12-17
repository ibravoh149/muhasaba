import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import * as Location from 'expo-location';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { getApiError } from '@/lib/api-error';
import { searchCities } from '@/lib/cities';
import { queryClient } from '@/lib/query-client';

type Place = {
  key: string;
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  timezone?: string;
  label: string;
};

async function describe(latitude: number, longitude: number): Promise<Pick<Place, 'city' | 'country' | 'label'>> {
  try {
    const [found] = await Location.reverseGeocodeAsync({ latitude, longitude });
    const city = found?.city ?? found?.subregion ?? found?.region ?? undefined;
    const country = found?.country ?? undefined;
    const label = [city, found?.region !== city ? found?.region : null, country].filter(Boolean).join(', ');
    return { city, country, label };
  } catch {
    return { label: '' };
  }
}

/**
 * Lets the user set or change their location: from GPS, or by searching for a city
 * when they would rather not share their position.
 */
export function LocationSheet({
  visible,
  onClose,
  onSaved,
}: Readonly<{ visible: boolean; onClose: () => void; onSaved?: () => void }>) {
  const { t } = useTranslation();
  const { user, setLocationDone } = useAuth();
  const [query, setQuery] = useState('');
  const [online, setOnline] = useState<{ query: string; places: Place[] } | null>(null);
  const [busy, setBusy] = useState<'gps' | 'search' | 'save' | null>(null);

  const text = query.trim();
  const listed = useMemo<Place[]>(() => searchCities(text), [text]);
  const onlineResults = online?.query === text ? online.places : null;
  const results = listed.length > 0 ? listed : onlineResults;

  async function save(place: Pick<Place, 'latitude' | 'longitude' | 'city' | 'country' | 'timezone'>) {
    setBusy('save');
    try {
      await api.patch('/users/profile', {
        location: {
          latitude: place.latitude,
          longitude: place.longitude,
          // Listed cities know their timezone; otherwise the place is assumed to be where the phone is.
          timezone: place.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
          ...(place.city ? { city: place.city } : {}),
          ...(place.country ? { country: place.country } : {}),
        },
        first_name: user?.firstName,
        last_name: user?.lastName,
      });
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      setLocationDone();
      setQuery('');
      setOnline(null);
      onSaved?.();
      onClose();
    } catch (e) {
      Alert.alert(t('common.error'), t(getApiError(e) as never));
    } finally {
      setBusy(null);
    }
  }

  async function useCurrent() {
    setBusy('gps');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setBusy(null);
        Alert.alert(t('setup.locationDeniedTitle'), t('location.deniedUseSearch'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('setup.openSettings'), onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const named = await describe(coords.latitude, coords.longitude);
      await save({ latitude: coords.latitude, longitude: coords.longitude, ...named });
    } catch {
      setBusy(null);
      Alert.alert(t('common.error'), t('location.gpsFailed'));
    }
  }

  /** For places missing from the bundled list: asks the phone's geocoder. */
  async function searchOnline() {
    if (text.length < 2 || listed.length > 0) return;
    setBusy('search');
    try {
      const found = (await Location.geocodeAsync(text)).slice(0, 5);
      const places = await Promise.all(
        found.map(async ({ latitude, longitude }, i) => {
          const named = await describe(latitude, longitude);
          return { key: `${i}-${latitude}-${longitude}`, latitude, longitude, ...named, label: named.label || text };
        }),
      );
      // The geocoder often returns the same town several times.
      setOnline({ query: text, places: places.filter((p, i) => places.findIndex((o) => o.label === p.label) === i) });
    } catch {
      setOnline({ query: text, places: [] });
    } finally {
      setBusy(null);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('location.title')} maxHeight="85%">
      <View style={styles.content}>
        <Pressable style={styles.gpsRow} onPress={useCurrent} disabled={busy !== null}>
          <Ionicons name="navigate-outline" size={18} color={Palette.primaryShade4} />
          <ThemedText style={styles.gpsLabel}>{t('setup.useCurrentLocation')}</ThemedText>
          {busy === 'gps' && <ActivityIndicator color={Palette.primary} />}
        </Pressable>

        <ThemedText style={styles.or}>{t('location.orSearch')}</ThemedText>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.base500} />
          <TextInput
            style={styles.input}
            placeholder={t('location.searchPlaceholder')}
            placeholderTextColor={Palette.base500}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={searchOnline}
            returnKeyType="search"
            autoCorrect={false}
          />
          {busy === 'search' && <ActivityIndicator color={Palette.primary} />}
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {results?.length === 0 && <ThemedText style={styles.empty}>{t('location.noResults')}</ThemedText>}
          {!results && text.length >= 2 && busy !== 'search' && (
            <Pressable style={styles.result} onPress={searchOnline} disabled={busy !== null}>
              <Ionicons name="globe-outline" size={18} color={Palette.primaryShade4} />
              <ThemedText style={styles.searchAction}>{t('location.searchOnline')}</ThemedText>
            </Pressable>
          )}
          {results?.map((place) => (
            <Pressable
              key={place.key}
              style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
              onPress={() => save(place)}
              disabled={busy !== null}
            >
              <Ionicons name="location-outline" size={18} color={Palette.primaryShade4} />
              <ThemedText style={styles.resultLabel}>{place.label}</ThemedText>
            </Pressable>
          ))}
          {busy === 'save' && <ActivityIndicator color={Palette.primary} style={styles.saving} />}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  gpsLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  or: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    marginTop: Spacing.xs,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.white,
    padding: 0,
  },
  searchAction: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade4,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.primaryShade1,
  },
  resultPressed: {
    opacity: 0.7,
  },
  resultLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  empty: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    paddingVertical: Spacing.md,
  },
  saving: {
    marginTop: Spacing.md,
  },
});
