import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { hasTarget } from '@/lib/challenge-goals';
import { isIslamHouseUrl } from '@/lib/library';

const LEARNING_KEY = 'islamicLearning';
// Android's built-in web view can't show a PDF, so the book opens in the system viewer there.
const READS_IN_APP = Platform.OS === 'ios';

export default function LibraryReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ url?: string; title?: string; author?: string; size?: string; sourceUrl?: string }>();
  const { data: configs = [] } = useUserDeedConfigs();
  const [loading, setLoading] = useState(READS_IN_APP);
  const [failed, setFailed] = useState(false);

  const url = isIslamHouseUrl(params.url) ? params.url : null;
  const sourceUrl = isIslamHouseUrl(params.sourceUrl) ? params.sourceUrl : null;
  const learning = configs.find((c) => c.category_id.key === LEARNING_KEY && hasTarget(c));

  function openOutside() {
    if (url) WebBrowser.openBrowserAsync(url).catch(() => setFailed(true));
  }

  const showWebView = READS_IN_APP && !!url && !failed;

  return (
    <>
      <Stack.Screen options={{ title: params.title ?? t('library.title') }} />
      <View style={styles.root}>
        {showWebView ? (
          <WebView
            source={{ uri: url }}
            style={styles.web}
            originWhitelist={['https://*']}
            javaScriptEnabled={false}
            onShouldStartLoadWithRequest={(request) => isIslamHouseUrl(request.url)}
            onLoadEnd={() => setLoading(false)}
            onError={() => setFailed(true)}
            onHttpError={() => setFailed(true)}
          />
        ) : (
          <View style={styles.panel}>
            <Ionicons name="book-outline" size={40} color={Palette.accent} />
            <ThemedText style={styles.title}>{params.title}</ThemedText>
            {params.author ? <ThemedText style={styles.meta}>{params.author}</ThemedText> : null}
            {params.size ? <ThemedText style={styles.meta}>PDF · {params.size}</ThemedText> : null}
            {url ? (
              <>
                {failed ? <ThemedText style={styles.meta}>{t('library.openFailed')}</ThemedText> : null}
                <ThemedButton label={t('library.openBook')} onPress={openOutside} />
              </>
            ) : (
              <ThemedText style={styles.meta}>{t('library.notAvailable')}</ThemedText>
            )}
          </View>
        )}

        {showWebView && loading ? (
          <View style={styles.loading} pointerEvents="none">
            <ActivityIndicator color={Palette.primary} />
            <ThemedText style={styles.meta}>{t('library.loadingBook')}</ThemedText>
          </View>
        ) : null}

        <View style={[styles.bar, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <Pressable
            hitSlop={8}
            disabled={!sourceUrl}
            onPress={() => sourceUrl && WebBrowser.openBrowserAsync(sourceUrl).catch(() => {})}
            accessibilityRole="link"
          >
            <ThemedText style={styles.source}>{t('library.source')}</ThemedText>
          </Pressable>
          {learning ? (
            <ThemedButton
              label={t('library.logReading')}
              variant="secondary"
              style={styles.logButton}
              onPress={() => router.push(`/(questionnaire)/${learning.id}?categoryKey=${LEARNING_KEY}`)}
            />
          ) : null}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  web: { flex: 1, backgroundColor: Palette.background },
  panel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    lineHeight: FontSizes.lg * 1.4,
    color: Palette.white,
    textAlign: 'center',
  },
  meta: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  loading: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.primaryShade1,
    backgroundColor: Palette.background,
  },
  source: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  logButton: {
    flexShrink: 1,
  },
});
