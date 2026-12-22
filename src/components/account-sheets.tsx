import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { api } from '@/lib/api';
import { getApiError } from '@/lib/api-error';
import { queryClient } from '@/lib/query-client';

const MIN_PASSWORD_LENGTH = 8;

type SheetProps = Readonly<{ visible: boolean; onClose: () => void }>;

function useSubmit(onDone: () => void) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  async function submit(request: () => Promise<unknown>, doneMessage: string) {
    setSaving(true);
    try {
      await request();
      onDone();
      Alert.alert(doneMessage);
    } catch (e) {
      Alert.alert(t('common.error'), t(getApiError(e) as never));
    } finally {
      setSaving(false);
    }
  }
  return { saving, submit };
}

export function ChangePasswordSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const keyboardInset = useKeyboardInset();

  function close() {
    setCurrent('');
    setNext('');
    setRepeat('');
    onClose();
  }
  const { saving, submit } = useSubmit(close);

  const tooShort = next.length > 0 && next.length < MIN_PASSWORD_LENGTH;
  const mismatch = repeat.length > 0 && repeat !== next;
  const ready = current.length > 0 && next.length >= MIN_PASSWORD_LENGTH && repeat === next;

  return (
    <BottomSheet visible={visible} onClose={close} title={t('account.changePassword')}>
      <View style={[styles.content, keyboardInset > 0 && { paddingBottom: keyboardInset }]}>
        <ThemedInput
          label={t('account.currentPassword')}
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <ThemedInput
          label={t('account.newPassword')}
          value={next}
          onChangeText={setNext}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <ThemedInput
          label={t('account.repeatPassword')}
          value={repeat}
          onChangeText={setRepeat}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {tooShort ? (
          <ThemedText style={styles.hint}>{t('account.passwordTooShort', { count: MIN_PASSWORD_LENGTH })}</ThemedText>
        ) : null}
        {mismatch ? <ThemedText style={styles.hint}>{t('account.passwordMismatch')}</ThemedText> : null}
        <ThemedButton
          label={t('common.save')}
          onPress={() =>
            submit(
              () => api.patch('/auth/change-password', { current_password: current, new_password: next }),
              t('account.passwordChanged'),
            )
          }
          loading={saving}
          disabled={!ready}
        />
        <ThemedButton label={t('common.cancel')} variant="ghost" onPress={close} disabled={saving} />
      </View>
    </BottomSheet>
  );
}

export function EditNameSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const { user, retryRestore } = useAuth();
  const [first, setFirst] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const keyboardInset = useKeyboardInset();

  const firstName = first ?? user?.firstName ?? '';
  const lastName = last ?? user?.lastName ?? '';

  function close() {
    setFirst(null);
    setLast(null);
    onClose();
  }
  const { saving, submit } = useSubmit(close);

  async function save() {
    await api.patch('/users/profile', { first_name: firstName.trim(), last_name: lastName.trim() });
    await queryClient.invalidateQueries({ queryKey: ['profile'] });
    retryRestore();
  }

  return (
    <BottomSheet visible={visible} onClose={close} title={t('account.editName')}>
      <View style={[styles.content, keyboardInset > 0 && { paddingBottom: keyboardInset }]}>
        <ThemedInput label={t('account.firstName')} value={firstName} onChangeText={setFirst} autoCorrect={false} />
        <ThemedInput label={t('account.lastName')} value={lastName} onChangeText={setLast} autoCorrect={false} />
        <ThemedButton
          label={t('common.save')}
          onPress={() => submit(save, t('account.nameSaved'))}
          loading={saving}
          disabled={firstName.trim().length === 0 || lastName.trim().length === 0}
        />
        <ThemedButton label={t('common.cancel')} variant="ghost" onPress={close} disabled={saving} />
      </View>
    </BottomSheet>
  );
}

export function FeedbackSheet({ visible, onClose }: SheetProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const keyboardInset = useKeyboardInset();

  // Closing by mistake keeps what was typed; only a sent message clears it.
  function sent() {
    setTitle('');
    setDescription('');
    onClose();
  }
  const { saving, submit } = useSubmit(sent);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('account.feedback')}>
      <View style={[styles.content, keyboardInset > 0 && { paddingBottom: keyboardInset }]}>
        <ThemedText style={styles.body}>{t('account.feedbackIntro')}</ThemedText>
        <ThemedInput label={t('account.feedbackTitle')} value={title} onChangeText={setTitle} maxLength={120} />
        <ThemedInput
          label={t('account.feedbackMessage')}
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={2000}
          style={styles.message}
        />
        <ThemedButton
          label={t('account.feedbackSend')}
          onPress={() =>
            submit(
              () =>
                api.post('/feedback', {
                  title: title.trim(),
                  description: description.trim(),
                  category: 'app-feedback',
                }),
              t('account.feedbackSent'),
            )
          }
          loading={saving}
          disabled={title.trim().length === 0 || description.trim().length === 0}
        />
        <ThemedButton label={t('common.cancel')} variant="ghost" onPress={onClose} disabled={saving} />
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
  hint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.accent,
  },
  message: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
