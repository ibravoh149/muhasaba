import { useEffect, useRef, useState } from 'react';
import { ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useReportChallenge } from '@/hooks/use-challenges';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';
import { getApiError } from '@/lib/api-error';

// Sent to the admins as written, so these stay in English whatever the app language.
const REASONS = {
  inappropriate: 'Inappropriate content',
  spam: 'Spam or advertising',
  harassment: 'Harassment or abuse',
  other: 'Other',
} as const;
type ReasonKey = keyof typeof REASONS;
const SEND_BAR = 84;

export function ReportSheet({
  visible,
  onClose,
  challengeId,
  userId,
  personName,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  challengeId: string;
  userId?: string;
  personName?: string;
}>) {
  const { t } = useTranslation();
  const report = useReportChallenge();
  const [reason, setReason] = useState<ReasonKey | null>(null);
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const keyboardInset = useKeyboardInset();
  const { height } = useWindowDimensions();
  const scroll = useRef<ScrollViewInstance>(null);

  // The details box is at the bottom of the list, so it is brought above the keyboard.
  useEffect(() => {
    if (keyboardInset > 0) scroll.current?.scrollToEnd({ animated: true });
  }, [keyboardInset]);

  function close() {
    setReason(null);
    setDetails('');
    setSent(false);
    report.reset();
    onClose();
  }

  function submit() {
    if (!reason) return;
    const text = [REASONS[reason], details.trim()].filter(Boolean).join(': ');
    report.mutate({ id: challengeId, reason: text, userId }, { onSuccess: () => setSent(true) });
  }

  const title = userId ? t('report.personTitle', { name: personName ?? '' }) : t('report.challengeTitle');

  return (
    <BottomSheet visible={visible} onClose={close} title={title}>
      {sent ? (
        <View style={styles.content}>
          <ThemedText style={styles.body}>{t('report.thanks')}</ThemedText>
          <ThemedButton label={t('common.ok')} onPress={close} />
        </View>
      ) : (
        <ScrollView
          ref={scroll}
          style={{ maxHeight: Math.max(120, height * 0.75 - keyboardInset - SEND_BAR) }}
          contentContainerStyle={styles.content}
          onContentSizeChange={() => {
            if (keyboardInset > 0) scroll.current?.scrollToEnd({ animated: false });
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <ThemedText style={styles.body}>{t('report.body')}</ThemedText>
          {(Object.keys(REASONS) as ReasonKey[]).map((key) => (
            <SelectOption
              key={key}
              label={t(`report.reason_${key}`)}
              selected={reason === key}
              onPress={() => setReason(key)}
            />
          ))}
          <ThemedInput
            label={t('report.detailsLabel')}
            value={details}
            onChangeText={setDetails}
            maxLength={400}
            multiline
            style={styles.details}
          />
          {report.error ? <ThemedText style={styles.error}>{t(getApiError(report.error) as never)}</ThemedText> : null}
        </ScrollView>
      )}
      {sent ? null : (
        <View style={[styles.sendBar, { marginBottom: keyboardInset }]}>
          <ThemedButton
            label={t('report.submit')}
            onPress={submit}
            loading={report.isPending}
            disabled={!reason || (reason === 'other' && details.trim().length === 0)}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  details: { maxHeight: 96 },
  sendBar: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base400,
  },
  error: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.danger,
  },
});
