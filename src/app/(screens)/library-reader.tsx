import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, type NativeScrollEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { downloadedFolderUri, downloadedUri, openDownloaded, useBookDownloads } from '@/lib/book-downloads';
import { isGoalSetUp } from '@/lib/challenge-goals';
import { isBookFileUrl, isIslamHouseUrl } from '@/lib/library';
import { loadReadingList, notedBook, saveReading } from '@/lib/reading-list';

const LEARNING_KEY = 'islamicLearning';
// Android's built-in web view can't show a PDF, so the book opens in the system viewer there.
const READS_IN_APP = Platform.OS === 'ios';

export default function LibraryReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ url?: string }>();
  const { user } = useAuth();
  const webRef = useRef<WebView<object>>(null);
  const place = useRef({ offset: 0, fraction: 0 });
  const resumeAt = useRef(0);
  const { data: configs = [] } = useUserDeedConfigs();
  const [loading, setLoading] = useState(READS_IN_APP);
  const [failed, setFailed] = useState(false);

  const url = isIslamHouseUrl(params.url) ? params.url : null;
  const book = notedBook(url);
  const { books: downloads } = useBookDownloads();
  const saved = downloads.find((b) => b.url === url);
  const localUri = saved ? downloadedUri(saved) : null;
  const sourceUrl = isIslamHouseUrl(book?.sourceUrl) ? book.sourceUrl : null;
  const learning = configs.find((c) => c.category_id.key === LEARNING_KEY && isGoalSetUp(c));

  const userId = user?.id;
  const shown = useRef(!READS_IN_APP);

  useEffect(() => {
    if (!userId || !book) return;
    let left = false;
    const keep = () => {
      if (shown.current) saveReading(userId, { ...book, ...place.current, openedAt: Date.now() });
    };
    loadReadingList(userId).then((list) => {
      if (left) return;
      const saved = list.find((e) => e.url === book.url);
      if (saved) {
        place.current = { offset: saved.offset, fraction: saved.fraction };
        resumeAt.current = saved.offset;
      }
      keep();
    });
    const timer = setInterval(keep, 5000);
    return () => {
      left = true;
      clearInterval(timer);
      keep();
    };
  }, [userId, book]);

  function trackPlace(event: { nativeEvent: Pick<NativeScrollEvent, 'contentOffset' | 'contentSize' | 'layoutMeasurement'> }) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const room = contentSize.height - layoutMeasurement.height;
    if (room <= 0) return;
    place.current = { offset: contentOffset.y, fraction: Math.min(1, Math.max(0, contentOffset.y / room)) };
  }

  function resume() {
    setLoading(false);
    shown.current = !failed;
    if (resumeAt.current > 0) {
      webRef.current?.injectJavaScript(`window.scrollTo(0, ${Math.round(resumeAt.current)}); true;`);
    }
  }

  function shareSaved(uri: string) {
    try {
      // Loaded here, not at the top: a build without the sharing module must still start.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Sharing = require('expo-sharing') as typeof import('expo-sharing');
      Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }).catch(() => setFailed(true));
    } catch {
      setFailed(true);
    }
  }

  function openOutside() {
    if (saved && localUri) {
      // No PDF app on the phone: the share sheet at least offers printing or sending it on.
      openDownloaded(saved).catch(() => shareSaved(localUri));
      return;
    }
    if (url) WebBrowser.openBrowserAsync(url).catch(() => setFailed(true));
  }

  const showWebView = READS_IN_APP && isBookFileUrl(url) && !failed;

  return (
    <>
      <Stack.Screen options={{ title: book?.title ?? t('library.title') }} />
      <View style={styles.root}>
        {showWebView ? (
          <WebView
            source={{ uri: localUri ?? url }}
            style={styles.web}
            originWhitelist={['https://*', 'file://*']}
            allowingReadAccessToURL={saved ? downloadedFolderUri(saved) : undefined}
            // Scripts are on only so the reader can be scrolled back to the saved place;
            // the view opens nothing but PDF files, which run none.
            javaScriptEnabled
            onShouldStartLoadWithRequest={(request) => isBookFileUrl(request.url) || (!!localUri && request.url === localUri)}
            ref={webRef}
            onLoadEnd={resume}
            onScroll={trackPlace}
            onError={() => setFailed(true)}
            onHttpError={() => setFailed(true)}
          />
        ) : (
          <View style={styles.panel}>
            <Ionicons name="book-outline" size={40} color={Palette.accent} />
            {book ? <ThemedText style={styles.title}>{book.title}</ThemedText> : null}
            {book?.author ? <ThemedText style={styles.meta}>{book.author}</ThemedText> : null}
            {book?.size ? <ThemedText style={styles.meta}>PDF · {book.size}</ThemedText> : null}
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
