import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack } from 'expo-router';

import { PlaceList } from '@/components/visiting/visiting-plans';
import { Palette, Spacing } from '@/constants/theme';

export default function VisitPlacesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <>
      <Stack.Screen options={{ title: t('visiting.places.title') }} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <PlaceList />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
});
