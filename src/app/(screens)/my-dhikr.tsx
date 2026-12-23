import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { Palette, Spacing } from '@/constants/theme';
import { useAdhkar, useSaveOwnDhikr } from '@/hooks/use-adhkar';
import { OWN_SET } from '@/lib/adhkar';
import { alertChangeNotSaved } from '@/lib/log-error';

const TEXT_MAX = 2000;
const COUNT_MAX = 1000;

export default function MyDhikrScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useAdhkar(i18n.language);
  const saveMutation = useSaveOwnDhikr();

  const existing = id ? data?.sets.find((s) => s.key === OWN_SET)?.items.find((item) => item.id === id) : undefined;
  const [text, setText] = useState(existing?.arabic ?? '');
  const [meaning, setMeaning] = useState(existing?.translation ?? '');
  const [count, setCount] = useState(String(existing?.count ?? 1));

  const times = Number(count);
  const canSave = text.trim().length > 0 && Number.isInteger(times) && times >= 1 && times <= COUNT_MAX;

  function save() {
    saveMutation.mutate(
      { id: existing?.id, text: text.trim(), meaning: meaning.trim() || null, count: times },
      { onSuccess: () => router.back(), onError: alertChangeNotSaved },
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t(existing ? 'adhkar.own.edit' : 'adhkar.own.new') }} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ThemedInput
            label={t('adhkar.own.text')}
            placeholder={t('adhkar.own.textPlaceholder')}
            value={text}
            onChangeText={setText}
            maxLength={TEXT_MAX}
            multiline
            style={styles.long}
          />
          <ThemedInput
            label={t('adhkar.own.meaning')}
            accessibilityLabel={t('adhkar.own.meaning')}
            value={meaning}
            onChangeText={setMeaning}
            maxLength={TEXT_MAX}
            multiline
            style={styles.long}
          />
          <ThemedInput
            label={t('adhkar.own.count')}
            value={count}
            onChangeText={(value) => setCount(value.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            error={count !== '' && !(times >= 1 && times <= COUNT_MAX) ? t('adhkar.own.countRange', { max: COUNT_MAX }) : undefined}
          />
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
  long: { minHeight: 96, textAlignVertical: 'top' },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
});
