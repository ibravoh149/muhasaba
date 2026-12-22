import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, type NativeScrollEvent, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { WebView } from 'react-native-webview';

import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Ionicons } from '@expo/vector-icons';

import { BookPdf } from '@/components/book-pdf';
import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useBookReadingTimer } from '@/hooks/use-book-reading-timer';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import {
  downloadedFolderUri,
  downloadedUri,
  loadDownloads,
  openDownloaded,
  useBookDownloads,
} from '@/lib/book-downloads';
import { isGoalSetUp } from '@/lib/challenge-goals';
import { isBookFileUrl, isIslamHouseUrl } from '@/lib/library';
import { alertLogNotSaved } from '@/lib/log-error';
import { loadReadingList, notedBook, saveReading } from '@/lib/reading-list';

const LEARNING_KEY = 'islamicLearning';
// Android's built-in web view can't show a PDF, so the book opens in the system viewer there.
const READS_IN_APP = Platform.OS === 'ios';
// A pages goal can't be counted from a PDF, so after this much reading the app asks on the way out.
const ASK_PAGES_AFTER_MIN = 3;
const RING = 2 * Math.PI * 12;

function TimeRing({ progress }: Readonly<{ progress: number }>) {
  return (
    <Svg width={30} height={30} viewBox="0 0 30 30">
      <Circle cx={15} cy={15} r={12} stroke={Palette.base700} strokeWidth={3} fill="none" />
      {progress > 0 ? <Circle
        cx={15}
        cy={15}
        r={12}
        stroke={Palette.primaryShade3}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${RING * Math.min(1, Math.max(0, progress))} ${RING}`}
        transform="rotate(-90 15 15)"
      /> : null}
    </Svg>
  );
}

export default function LibraryReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ url?: string }>();
  const { user } = useAuth();
  const webRef = useRef<WebView<object>>(null);
  const place = useRef<{ offset: number; fraction: number; page?: number; pages?: number }>({ offset: 0, fraction: 0 });
  const [startPage, setStartPage] = useState<number | null>(BookPdf ? null : 1);
  const resumeAt = useRef(0);
  const { data: configs = [] } = useUserDeedConfigs();
  const [loading, setLoading] = useState(READS_IN_APP || !!BookPdf);
  const [failed, setFailed] = useState(false);

  const url = isIslamHouseUrl(params.url) ? params.url : null;
  const book = notedBook(url);
  const { books: downloads } = useBookDownloads();
  const saved = downloads.find((b) => b.url === url);
  const localUri = saved ? downloadedUri(saved) : null;
  const sourceUrl = isIslamHouseUrl(book?.sourceUrl) ? book.sourceUrl : null;
  const learning = configs.find((c) => c.category_id.key === LEARNING_KEY && isGoalSetUp(c) && !c.paused_at);

  const userId = user?.id;
  useEffect(() => {
    if (userId) loadDownloads(userId);
  }, [userId]);
  const shown = useRef(!READS_IN_APP && !BookPdf);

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
        place.current = { offset: saved.offset, fraction: saved.fraction, page: saved.page, pages: saved.pages };
        resumeAt.current = saved.offset;
      }
      setStartPage(saved?.page && saved.page > 0 ? saved.page : 1);
      keep();
    });
    const timer = setInterval(keep, 5000);
    return () => {
      left = true;
      clearInterval(timer);
      keep();
    };
  }, [userId, book]);

  // The source page opens over the reader, which stays the focused screen: reading stops
  // counting until it is closed.
  const [atSource, setAtSource] = useState(false);
  function openSource() {
    if (!sourceUrl) return;
    setAtSource(true);
    WebBrowser.openBrowserAsync(sourceUrl)
      .catch(() => {})
      .finally(() => setAtSource(false));
  }

  const showPdf = !!BookPdf && isBookFileUrl(url) && !failed;
  const showWebView = !showPdf && READS_IN_APP && isBookFileUrl(url) && !failed;
  const inApp = showPdf || showWebView;
  const timer = useBookReadingTimer({
    userId,
    config: learning,
    reading: inApp && !loading && !atSource,
    countsPages: showPdf,
  });
  const logPath = learning ? `/(questionnaire)/${learning.id}?categoryKey=${LEARNING_KEY}` : null;
  const [savingNow, setSavingNow] = useState(false);

  const [askedPages, setAskedPages] = useState(false);
  const askPages = !!learning && !timer.tracked && !askedPages && timer.readMinutes >= ASK_PAGES_AFTER_MIN;
  const allowLeaveRef = useRef(() => {});
  const allowLeave = usePreventRemove(askPages, ({ repeat }) => {
    Alert.alert(t('library.leaveLogTitle'), t('library.leaveLogPages'), [
      {
        text: t('library.notNow'),
        style: 'cancel',
        onPress: () => {
          setAskedPages(true);
          repeat();
        },
      },
      {
        text: t('library.logReading'),
        onPress: () => {
          setAskedPages(true);
          allowLeaveRef.current();
          router.back();
          if (logPath) router.push(logPath as never);
        },
      },
    ]);
  });

  useEffect(() => {
    allowLeaveRef.current = allowLeave;
  }, [allowLeave]);

  // A book opened in another app can't be timed, so the time away is offered on the way back.
  const outside = useRef(false);
  const leftAt = useRef(0);
  const timedGoal = timer.unit === 'minutes';
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        if (outside.current && !leftAt.current) leftAt.current = Date.now();
        return;
      }
      outside.current = false;
      if (!leftAt.current || !logPath) return;
      const minutes = Math.round((Date.now() - leftAt.current) / 60000);
      leftAt.current = 0;
      if (minutes < 1) return;
      Alert.alert(t('library.leaveLogTitle'), timedGoal ? t('library.backLogBody', { minutes }) : t('library.leaveLogPages'), [
        { text: t('library.notNow'), style: 'cancel' },
        {
          text: t('library.logReading'),
          onPress: () => router.push(`${logPath}${timedGoal ? `&prefill=${minutes}` : ''}` as never),
        },
      ]);
    });
    return () => sub.remove();
  }, [logPath, timedGoal, router, t]);

  async function logFromBar() {
    setSavingNow(true);
    await timer.save().catch(() => {});
    setSavingNow(false);
    if (logPath) router.push(logPath as never);
  }

  async function logAtTarget() {
    setSavingNow(true);
    try {
      await timer.save();
      timer.closePrompt();
    } catch (error) {
      alertLogNotSaved(error);
    } finally {
      setSavingNow(false);
    }
  }

  function pdfLoaded(pages: number) {
    setLoading(false);
    shown.current = true;
    // A book last read in the older viewer has only how far down it was.
    if (!place.current.page && place.current.fraction > 0) {
      setStartPage(Math.max(1, Math.round(place.current.fraction * pages)));
    }
  }

  function pdfPage(page: number, pages: number) {
    place.current = { offset: 0, fraction: pages > 0 ? page / pages : 0, page, pages };
    timer.onPage(page);
  }

  function trackPlace(event: { nativeEvent: Pick<NativeScrollEvent, 'contentOffset' | 'contentSize' | 'layoutMeasurement'> }) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const room = contentSize.height - layoutMeasurement.height;
    if (room <= 0) return;
    place.current = { offset: contentOffset.y, fraction: Math.min(1, Math.max(0, contentOffset.y / room)) };
    timer.touch();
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
      outside.current = true;
      openDownloaded(saved).catch(() => shareSaved(localUri));
      return;
    }
    if (url) WebBrowser.openBrowserAsync(url).catch(() => setFailed(true));
  }

  return (
    <>
      <Stack.Screen options={{ title: book?.title ?? t('library.title') }} />
      <View style={styles.root}>
        {showPdf && BookPdf && startPage !== null && (localUri ?? url) ? (
          <View style={styles.web} onTouchStart={timer.touch}>
            <BookPdf
              source={{ uri: (localUri ?? url) as string, cache: true }}
              page={startPage}
              style={styles.web}
              trustAllCerts={false}
              onLoadComplete={pdfLoaded}
              onPageChanged={pdfPage}
              onError={() => setFailed(true)}
            />
          </View>
        ) : showWebView ? (
          <View style={styles.web} onTouchStart={timer.touch}>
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
          </View>
        ) : (
          <View style={styles.panel}>
            <Ionicons name="book-outline" size={40} color={Palette.accent} />
            {book ? <ThemedText style={styles.title}>{book.title}</ThemedText> : null}
            {book?.author ? <ThemedText style={styles.meta}>{book.author}</ThemedText> : null}
            {book?.size ? <ThemedText style={styles.meta}>PDF · {book.size}</ThemedText> : null}
            {url ? (
              <>
                {failed ? <ThemedText style={styles.meta}>{t('library.openFailed')}</ThemedText> : null}
                {failed && (BookPdf || READS_IN_APP) ? (
                  <ThemedButton
                    label={t('common.retry')}
                    onPress={() => {
                      setLoading(true);
                      setFailed(false);
                    }}
                  />
                ) : null}
                <ThemedButton
                  label={t('library.openBook')}
                  variant={failed && (BookPdf || READS_IN_APP) ? 'secondary' : 'primary'}
                  onPress={openOutside}
                />
              </>
            ) : (
              <ThemedText style={styles.meta}>{t('library.notAvailable')}</ThemedText>
            )}
          </View>
        )}

        {inApp && loading ? (
          <View style={styles.loading} pointerEvents="none">
            <ActivityIndicator color={Palette.primary} />
            <ThemedText style={styles.meta}>{t('library.loadingBook')}</ThemedText>
          </View>
        ) : null}

        <View style={[styles.bar, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <Pressable
            hitSlop={8}
            disabled={!sourceUrl}
            onPress={openSource}
            accessibilityRole="link"
          >
            <ThemedText style={styles.source}>{t('library.source')}</ThemedText>
          </Pressable>
          {learning && timer.tracked && inApp && timer.ready ? (
            <View style={styles.timer}>
              <TimeRing progress={timer.target > 0 ? timer.amount / timer.target : 0} />
              <View style={styles.timerText}>
                <ThemedText style={styles.timerValue}>
                  {t(timer.unit === 'minutes' ? 'library.readingProgress' : 'library.readingProgressPages', {
                    read: timer.amount,
                    target: timer.target,
                  })}
                </ThemedText>
                <ThemedText style={styles.source} numberOfLines={1}>
                  {t(timer.idle ? 'library.readingPaused' : 'library.todaysReading')}
                </ThemedText>
              </View>
              <ThemedButton
                label={t('library.logNow')}
                variant="secondary"
                size="sm"
                fullWidth={false}
                onPress={logFromBar}
                loading={savingNow && !timer.prompt}
              />
            </View>
          ) : null}
          {learning && !(timer.tracked && inApp && timer.ready) && logPath ? (
            <ThemedButton
              label={t('library.logReading')}
              variant="secondary"
              style={styles.logButton}
              onPress={() => router.push(logPath as never)}
            />
          ) : null}
        </View>

        <BottomSheet visible={timer.prompt} onClose={timer.closePrompt}>
          <View style={styles.prompt}>
            <View style={styles.promptIcon}>
              <Ionicons name="book-outline" size={26} color={Palette.primaryShade3} />
            </View>
            <ThemedText style={styles.title}>{t('library.targetTitle')}</ThemedText>
            <ThemedText style={styles.meta}>
              {timer.unit === 'minutes'
                ? t('library.targetBody', { minutes: timer.amount })
                : t('library.targetBodyPages', { count: timer.amount })}
            </ThemedText>
            <ThemedButton
              label={
                timer.unit === 'minutes'
                  ? t('library.logMinutes', { minutes: timer.amount })
                  : t('library.logPages', { count: timer.amount })
              }
              onPress={logAtTarget}
              loading={savingNow}
              style={styles.promptButton}
            />
            <ThemedButton
              label={t('library.keepReading')}
              variant="secondary"
              onPress={timer.closePrompt}
              style={styles.promptButton}
            />
          </View>
        </BottomSheet>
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
    flexWrap: 'wrap',
    gap: Spacing.sm,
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
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexBasis: '100%',
  },
  timerText: {
    flex: 1,
  },
  timerValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    fontVariant: ['tabular-nums'],
    color: Palette.white,
  },
  prompt: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
  },
  promptIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(63,163,158,0.16)',
  },
  promptButton: {
    alignSelf: 'stretch',
  },
});
