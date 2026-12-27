import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  type ScrollViewProps,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { LinearGradient } from 'expo-linear-gradient';

import { Ionicons } from '@expo/vector-icons';

import { Palette, Spacing } from '@/constants/theme';

const SLACK = 24;
const FADE = 56;
// The colour the content fades into, and the same colour with no opacity to fade from.
const FADES = {
  page: ['rgba(18, 26, 26, 0)', Palette.background],
  sheet: ['rgba(24, 36, 36, 0)', Palette.primaryShade1],
} as const;

/**
 * A vertical scroll view that shows when there is more below what is on screen: its bottom
 * fades out under an arrow that scrolls on. It fills the space it is given.
 */
export function HintedScrollView({
  scrollRef,
  bottomInset = 0,
  surface = 'page',
  children,
  ...rest
}: Readonly<Omit<ScrollViewProps, 'onLayout' | 'onScroll' | 'onContentSizeChange'> & {
    scrollRef?: RefObject<ScrollViewInstance | null>;
    // The height of a bar drawn over the bottom of the scroll view, so the hint sits above it.
    bottomInset?: number;
    // What it is drawn on: a bottom sheet is a shade lighter than a page.
    surface?: keyof typeof FADES;
  }>) {
  const own = useRef<ScrollViewInstance>(null);
  const ref = scrollRef ?? own;
  const at = useRef({ shown: 0, whole: 0, y: 0 });
  const [more, setMore] = useState(false);
  // With the keyboard up the bar the hint sits on is behind it.
  const [typing, setTyping] = useState(false);
  // How much of the scroll view the keyboard covers. A page that is not pushed up by a
  // keyboard-avoiding parent gets this much room at its end, so its last box can scroll clear.
  const [covered, setCovered] = useState(0);
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const limit = useRef<number | null>(null);
  const bring = useRef(() => {});
  const room = useRef(0);
  const { t } = useTranslation();

  useEffect(() => {
    // A box low on the page ends up behind the keyboard or the bar above it: bring it up.
    const bringUp = () => {
      const edge = limit.current;
      if (edge === null) return;
      limit.current = null;
      TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _width, height) => {
        const over = y + height - edge;
        if (over > 0) ref.current?.scrollTo({ y: at.current.y + over, animated: true });
      });
    };
    bring.current = bringUp;

    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setTyping(true);
      const top = event.endCoordinates.screenY;
      wrap.current?.measureInWindow((_x: number, y: number, _width: number, height: number) => {
        const under = Math.max(0, Math.round(y + height - top));
        // Covered: the bar is behind the keyboard too, so only the keyboard is in the way.
        limit.current = top - (under > 0 ? 0 : bottomInset) - Spacing.md;
        // No change in size means no content-size event to wait for.
        if (room.current === under) bringUp();
        room.current = under;
        setCovered(under);
      });
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setTyping(false);
      room.current = 0;
      setCovered(0);
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [bottomInset, ref]);

  const check = () => setMore(at.current.whole - at.current.shown - at.current.y > SLACK);

  return (
    <View style={styles.wrap} ref={wrap} collapsable={false}>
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
          bring.current();
        }}
        onScroll={(event) => {
          at.current.y = event.nativeEvent.contentOffset.y;
          check();
        }}
      >
        {children}
        {covered > 0 ? <View style={{ height: covered }} /> : null}
      </ScrollView>
      {more && !typing ? (
        <View style={[styles.root, { bottom: bottomInset }]} pointerEvents="box-none">
          <LinearGradient colors={FADES[surface]} style={styles.fade} pointerEvents="none" />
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
