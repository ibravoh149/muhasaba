import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAlmsRecipients, useRemoveAlmsRecipient, useSaveAlmsRecipient } from '@/hooks/use-alms';
import { ALMS_RECIPIENTS_MAX } from '@/lib/alms';
import { alertChangeNotSaved } from '@/lib/log-error';

const IOS_HEADER = 44;
const NAME_MAX = 60;
const ACCOUNT_SHAPE = /^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/;

export default function AlmsRecipientScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  // The last fields sit where the keyboard and the Save bar come up.
  const showEnd = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 350);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: recipients = [] } = useAlmsRecipients();
  const saveMutation = useSaveAlmsRecipient();
  const removeMutation = useRemoveAlmsRecipient();

  const existing = id ? recipients.find((r) => r.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [bank, setBank] = useState(existing?.bank ?? '');
  const [number, setNumber] = useState(existing?.account_number ?? '');
  const [accountName, setAccountName] = useState(existing?.account_name ?? '');

  const full = !existing && recipients.length >= ALMS_RECIPIENTS_MAX;
  const numberOk = number.trim() === '' || ACCOUNT_SHAPE.test(number.trim());
  const canSave = name.trim().length > 0 && numberOk && !full;

  function save() {
    saveMutation.mutate(
      {
        id: existing?.id,
        name: name.trim(),
        bank: bank.trim() || null,
        account_number: number.trim() || null,
        account_name: accountName.trim() || null,
      },
      { onSuccess: () => router.back(), onError: alertChangeNotSaved },
    );
  }

  function askRemove() {
    if (!existing) return;
    Alert.alert(t('alms.places.removeAsk', { name: existing.name }), t('alms.places.removeHint'), [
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
      <Stack.Screen options={{ title: t(existing ? 'alms.places.edit' : 'alms.places.add') }} />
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
          {full ? <ThemedText style={styles.hint}>{t('alms.places.full', { count: ALMS_RECIPIENTS_MAX })}</ThemedText> : null}
          <ThemedInput
            label={t('alms.places.name')}
            accessibilityLabel={t('alms.places.name')}
            placeholder={t('alms.places.namePlaceholder')}
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX}
            autoCapitalize="words"
          />
          <ThemedText style={styles.hint}>{t('alms.places.accountHint')}</ThemedText>
          <ThemedInput
            label={t('alms.places.bank')}
            accessibilityLabel={t('alms.places.bank')}
            value={bank}
            onChangeText={setBank}
            maxLength={60}
            autoCapitalize="words"
          />
          <ThemedInput
            label={t('alms.places.accountNumber')}
            accessibilityLabel={t('alms.places.accountNumber')}
            onFocus={showEnd}
            value={number}
            onChangeText={setNumber}
            maxLength={40}
            autoCapitalize="characters"
            autoCorrect={false}
            error={numberOk ? undefined : t('alms.places.accountNumberInvalid')}
          />
          <ThemedInput
            label={t('alms.places.accountName')}
            accessibilityLabel={t('alms.places.accountName')}
            onFocus={showEnd}
            value={accountName}
            onChangeText={setAccountName}
            maxLength={80}
            autoCapitalize="words"
          />
          {existing ? (
            <ThemedButton
              label={t('alms.places.remove')}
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
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, backgroundColor: Palette.background },
});
