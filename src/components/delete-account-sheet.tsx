import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useQuery } from '@tanstack/react-query';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { getApiError } from '@/lib/api-error';
import { queryClient } from '@/lib/query-client';

const DANGER = '#EF4444';

/** The sheet sits at the bottom of the screen, so on iOS the keyboard would cover its buttons. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => setInset(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return inset;
}

export function DeleteAccountSheet({ visible, onClose }: Readonly<{ visible: boolean; onClose: () => void }>) {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const keyboardInset = useKeyboardInset();

  const account = useQuery({
    queryKey: ['account'],
    queryFn: async () => (await api.get<{ has_password: boolean }>('/users/account')).data,
    enabled: visible,
  });
  const needsPassword = account.data?.has_password ?? false;

  function close() {
    setPassword('');
    onClose();
  }

  async function deleteAccount() {
    setDeleting(true);
    try {
      await api.delete('/users/account', { data: needsPassword ? { password } : {} });
      queryClient.clear();
      await signOut().catch(() => {});
    } catch (e) {
      setDeleting(false);
      Alert.alert(t('common.error'), t(getApiError(e) as never));
    }
  }

  function confirm() {
    Alert.alert(t('deleteAccount.confirmTitle'), t('deleteAccount.confirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('deleteAccount.confirmAction'), style: 'destructive', onPress: deleteAccount },
    ]);
  }

  return (
    <BottomSheet visible={visible} onClose={close} title={t('deleteAccount.title')}>
      <View style={[styles.content, keyboardInset > 0 && { paddingBottom: keyboardInset }]}>
        <ThemedText style={styles.body}>{t('deleteAccount.body')}</ThemedText>
        <ThemedText style={styles.body}>{t('deleteAccount.challenges')}</ThemedText>
        <ThemedText style={styles.warning}>{t('deleteAccount.permanent')}</ThemedText>

        {account.isLoading && <ActivityIndicator color={Palette.primary} />}
        {account.isError && <ThemedText style={styles.warning}>{t(getApiError(account.error) as never)}</ThemedText>}
        {needsPassword && (
          <ThemedInput
            label={t('deleteAccount.passwordLabel')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}

        <ThemedButton
          label={t('deleteAccount.action')}
          onPress={confirm}
          loading={deleting}
          disabled={!account.data || (needsPassword && password.length === 0)}
          style={styles.deleteButton}
        />
        <ThemedButton label={t('common.cancel')} variant="ghost" onPress={close} disabled={deleting} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  warning: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: DANGER,
  },
  deleteButton: {
    backgroundColor: DANGER,
  },
});
