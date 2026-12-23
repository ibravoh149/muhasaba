import { useCallback } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PressableScale, SkeletonList } from '@/components/motion';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { type AdhkarItem, useAdhkar, useRemoveOwnDhikr } from '@/hooks/use-adhkar';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { OWN_SET } from '@/lib/adhkar';
import { alertChangeNotSaved } from '@/lib/log-error';

export default function MyAdhkarScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isPending, refetch } = useAdhkar(i18n.language);
  const pull = usePullRefresh(refetch);
  // Adhkar added on another phone show without waiting for the day-long cache.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );
  const removeMutation = useRemoveOwnDhikr();

  const items = data?.sets.find((s) => s.key === OWN_SET)?.items ?? [];

  const edit = (item?: AdhkarItem) =>
    router.push({ pathname: '/(screens)/my-dhikr', params: item ? { id: item.id } : {} });

  function askRemove(item: AdhkarItem) {
    Alert.alert(t('adhkar.own.removeAsk'), item.arabic, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('adhkar.own.remove'),
        style: 'destructive',
        onPress: () => removeMutation.mutate(item.id, { onError: alertChangeNotSaved }),
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: t('adhkar.own.title') }} />
      <View style={styles.root}>
        {isPending ? (
          <SkeletonList rowHeight={72} />
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl {...pull} tintColor={Palette.white} />}
          >
            {items.length === 0 ? (
              <View style={styles.empty}>
                <ThemedText style={styles.emptyTitle}>{t('adhkar.own.empty')}</ThemedText>
                <ThemedText style={styles.emptyText}>{t('adhkar.own.emptyHint')}</ThemedText>
              </View>
            ) : null}
            {items.map((item) => (
              <View key={item.id} style={styles.row}>
                <PressableScale
                  scaleTo={0.985}
                  style={styles.rowMain}
                  onPress={() => edit(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('adhkar.own.edit')}: ${item.arabic}`}
                >
                  <ThemedText style={styles.rowText} numberOfLines={2}>
                    {item.arabic}
                  </ThemedText>
                  <ThemedText style={styles.rowCount}>{t('adhkar.own.times', { count: item.count })}</ThemedText>
                </PressableScale>
                <Pressable
                  style={styles.rowRemove}
                  hitSlop={8}
                  onPress={() => askRemove(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('adhkar.own.remove')}: ${item.arabic}`}
                >
                  <Ionicons name="trash-outline" size={18} color={Palette.base400} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton label={t('adhkar.own.add')} onPress={() => edit()} fullWidth />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.sm },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl * 2 },
  emptyTitle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white, textAlign: 'center' },
  emptyText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  rowMain: { flex: 1, padding: Spacing.md, gap: 4 },
  rowText: { fontFamily: Fonts.medium, fontSize: FontSizes.md, lineHeight: 24, color: Palette.white },
  rowCount: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  rowRemove: { paddingHorizontal: Spacing.md, alignSelf: 'stretch', justifyContent: 'center' },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
});
