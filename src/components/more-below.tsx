import { type RefObject, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, type ScrollViewInstance, type ScrollViewProps, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { LinearGradient } from 'expo-linear-gradient';

import { Ionicons } from '@expo/vector-icons';

import { Palette, Spacing } from '@/constants/theme';

const SLACK = 24;
const FADE = 56;
const CLEAR = 'rgba(18, 26, 26, 0)';

/**
 * A vertical scroll view that shows when there is more below what is on screen: its bottom
 * fades out under an arrow that scrolls on. It fills the space it is given.
 */
export function HintedScrollView({
  scrollRef,
  bottomInset = 0,
  children,
  ...rest
}: Readonly<Omit<ScrollViewProps, 'onLayout' | 'onScroll' | 'onContentSizeChange'> & {
    scrollRef?: RefObject<ScrollViewInstance | null>;
    // The height of a bar drawn over the bottom of the scroll view, so the hint sits above it.
    bottomInset?: number;
  }>) {
  const own = useRef<ScrollViewInstance>(null);
  const ref = scrollRef ?? own;
  const at = useRef({ shown: 0, whole: 0, y: 0 });
  const [more, setMore] = useState(false);
  // With the keyboard up the bar the hint sits on is behind it.
  const [typing, setTyping] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const check = () => setMore(at.current.whole - at.current.shown - at.current.y > SLACK);

  return (
    <View style={styles.wrap}>
      <ScrollView
        {...rest}
        ref={ref}
        scrollEventThrottle={32}
        onLayout={(event) => {
          at.current.shown = event.nativeEvent.layout.height;
          check();
        }}
        onContentSizeChange={(_width, height) => {
          at.current.whole = height;
          check();
        }}
        onScroll={(event) => {
          at.current.y = event.nativeEvent.contentOffset.y;
          check();
        }}
      >
        {children}
      </ScrollView>
      {more && !typing ? (
        <View style={[styles.root, { bottom: bottomInset }]} pointerEvents="box-none">
          <LinearGradient colors={[CLEAR, Palette.background]} style={styles.fade} pointerEvents="none" />
          {/* No hit slop: only the circle itself takes the tap, the rest goes to what is under it. */}
          <Pressable
            style={styles.arrow}
            onPress={() =>
              ref.current?.scrollTo({ y: at.current.y + (at.current.shown - bottomInset) * 0.8, animated: true })
            }
            accessibilityRole="button"
            accessibilityLabel={t('common.moreBelow')}
          >
            <Ionicons name="chevron-down" size={16} color={Palette.white} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  root: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE, alignItems: 'center', justifyContent: 'flex-end' },
  fade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginBottom: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.primary,
  },
});
