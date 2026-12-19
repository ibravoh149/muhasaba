import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';
import type { TFunction } from 'i18next';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useQuranDownload } from '@/hooks/use-quran-download';

function confirmRemove(t: TFunction, remove: () => void) {
  Alert.alert(t('quranReader.removeTitle'), t('quranReader.removeBody'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('quranReader.removeDownload'), style: 'destructive', onPress: remove },
  ]);
}

// The small "saved" note that stands in for the card once the download is done.
export function QuranSavedLink() {
  const { t } = useTranslation();
  const { status, remove } = useQuranDownload();
  if (status !== 'done') return null;
  return (
    <Pressable
      style={styles.savedLink}
      onPress={() => confirmRemove(t, remove)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityHint={t('quranReader.removeDownload')}
    >
      <Ionicons name="checkmark" size={13} color={Palette.primaryShade3} />
      <ThemedText style={styles.savedLinkText}>{t('quranReader.downloaded')}</ThemedText>
    </Pressable>
  );
}

export function QuranDownloadCard({ hideWhenSaved = false }: Readonly<{ hideWhenSaved?: boolean }>) {
  const { t } = useTranslation();
  const { status, progress, noSpace, download, cancel, remove } = useQuranDownload();

  const isDone = status === 'done';
  if (isDone && hideWhenSaved) return null;
  const percent = Math.round(progress * 100);

  let body = t('quranReader.offlineBody');
  if (isDone) body = t('quranReader.downloadedBody');
  else if (status === 'error') body = t(noSpace ? 'quranReader.downloadNoSpace' : 'quranReader.downloadFailed');
  else if (status === 'downloading') body = t('quranReader.downloading', { percent });

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, isDone && styles.iconDone]}>
          <Ionicons
            name={isDone ? 'checkmark' : 'cloud-download-outline'}
            size={20}
            color={isDone ? Palette.white : Palette.primaryShade4}
          />
        </View>
        <View style={styles.text}>
          <ThemedText style={styles.title}>
            {isDone ? t('quranReader.downloaded') : t('quranReader.offlineTitle')}
          </ThemedText>
          <ThemedText style={[styles.body, status === 'error' && styles.bodyError]}>{body}</ThemedText>
        </View>
        {status === 'downloading' && (
          <>
            <ActivityIndicator color={Palette.primary} />
            <Pressable onPress={cancel} hitSlop={8} accessibilityRole="button">
              <ThemedText style={styles.removeLabel}>{t('common.cancel')}</ThemedText>
            </Pressable>
          </>
        )}
        {(status === 'idle' || status === 'error') && (
          <Pressable style={styles.button} onPress={download} hitSlop={6}>
            <ThemedText style={styles.buttonLabel}>
              {status === 'error' ? t('common.retry') : t('quranReader.download')}
            </ThemedText>
          </Pressable>
        )}
        {isDone && (
          <Pressable onPress={() => confirmRemove(t, remove)} hitSlop={8}>
            <ThemedText style={styles.removeLabel}>{t('quranReader.removeDownload')}</ThemedText>
          </Pressable>
        )}
      </View>
      {status === 'downloading' && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(percent, 2)}%` }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  savedLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  savedLinkText: { fontFamily: Fonts.medium, fontSize: FontSizes.xs, color: Palette.base400 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDone: {
    backgroundColor: Palette.primary,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    lineHeight: 16,
    color: Palette.base400,
  },
  bodyError: {
    color: Palette.danger,
  },
  button: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  buttonLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  removeLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base500,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.background,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.primary,
  },
});
