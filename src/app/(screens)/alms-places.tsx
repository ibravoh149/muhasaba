import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { AlmsPlaceList } from '@/components/alms/alms-places';
import { Palette, Spacing } from '@/constants/theme';

export default function AlmsPlacesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();
  return (
    <>
      <Stack.Screen options={{ title: t('alms.places.title') }} />
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <AlmsPlaceList
          onGiven={(recipientId) =>
            router.push(`/(questionnaire)/${categoryId}?categoryKey=almsGiving&recipientId=${recipientId}`)
          }
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
});
