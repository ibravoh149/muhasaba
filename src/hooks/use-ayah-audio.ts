import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { requireOptionalNativeModule } from 'expo';

import { ayahAudioSource, type ReciterId, type SurahTimings } from '@/lib/memorize-offline';

// An app build made before audio was added has no player in it: the screen then goes
// without, instead of failing when the package is loaded.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = requireOptionalNativeModule('ExpoAudio') ? (require('expo-audio') as typeof import('expo-audio')) : null;

export const AUDIO_AVAILABLE = audio !== null;
export const REPEATS = [1, 3, 5] as const;
export type Repeat = (typeof REPEATS)[number];

// How often the place in the recitation is read, to follow it word by word.
const TICK = 80;
// A stretch of a recording starts and ends inside it, so it fades in and out, not cut.
const FADE = 0.3;
// A recitation that has not moved on for this long has failed without saying so.
const STALLED = 12000;
// A long ayah on a slow connection is given longer to start.
const SLOW_START = 30000;
// A recording on the phone that has not started by then is started again, twice at most.
const STUCK_START = 3000;

type Plan = {
  reciter: ReciterId;
  surah: number;
  ayahs: number[];
  // The surah of each ayah, when they are not all of one surah.
  surahs?: number[];
  index: number;
  // How many more times the ayah now playing is to be heard.
  left: number;
  repeat: number;
  // Wait as long as the ayah lasted before going on, to recite it back.
  gap: boolean;
  // Only this stretch of the recording is played, in seconds: for a part of one ayah.
  stretch?: { from: number; until: number };
};

/**
 * Plays ayahs of one surah, one after another: each as many times as asked, with an
 * optional silence after it as long as the ayah itself.
 */
export function useAyahAudio(
  timings?: SurahTimings,
  events?: {
    /** An ayah has been heard to its end for the last time asked; told its place in the list. */
    onAyahEnd?: (index: number) => void;
    /** The whole list has been played, not stopped. */
    onEnd?: () => void;
  },
) {
  const heard = useRef(events);
  useEffect(() => {
    heard.current = events;
  });
  const [index, setIndex] = useState<number | null>(null);
  // Read as the recitation goes, so timings that arrive after it started are still followed.
  const known = useRef(timings);
  useEffect(() => {
    known.current = timings;
  });
  const [now, setNow] = useState<number | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [word, setWord] = useState<number | null>(null);
  const plan = useRef<Plan | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = useRef<import('expo-audio').AudioPlayer | null>(null);
  const control = useRef({ start: (_plan: Plan) => {}, stop: () => {} });

  useEffect(() => {
    if (!audio) return;
    audio.setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    const made = audio.createAudioPlayer(null);
    player.current = made;

    let ticker: ReturnType<typeof setInterval> | null = null;
    // Where the recitation was when last read, and when it last moved.
    const seen = {
      time: 0,
      moved: 0,
      stale: 0,
      fresh: false,
      started: false,
      word: null as number | null,
      source: '',
      kicks: 0,
      sought: false,
    };

    const clearTimer = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
    const show = (next: number | null) => {
      if (seen.word === next) return;
      seen.word = next;
      setWord(next);
    };
    const stop = () => {
      made.volume = 1;
      clearTimer();
      if (ticker) clearInterval(ticker);
      ticker = null;
      plan.current = null;
      made.pause();
      setNow(null);
      setIndex(null);
      setWaiting(false);
      setPausing(false);
      show(null);
    };
    // The microphone leaves the phone's sound set up for measuring, which plays quietly. Only a mode
    // that does not mix with other apps' sound makes expo-audio put the phone back to normal playing.
    const setMode = () => {
      audio
        .setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: 'doNotMix' })
        .catch(() => {});
    };
    const finished = (lasted: number) => {
      if (!plan.current || timer.current) return;
      if (plan.current.gap) {
        setWaiting(true);
        show(null);
        timer.current = setTimeout(
          () => {
            timer.current = null;
            advance();
          },
          Math.max(1, lasted) * 1000,
        );
      } else {
        advance();
      }
    };
    const follow = () => {
      const current = plan.current;
      if (!current || timer.current) return;
      const stretch = current.stretch;
      if (stretch && !seen.sought) {
        if (made.isLoaded) {
          seen.sought = true;
          seen.moved = Date.now();
          made.volume = 0;
          made
            .seekTo(Math.max(0, stretch.from - FADE / 2))
            .then(() => {
              if (plan.current === current) made.play();
            })
            .catch(() => {});
        } else if (Date.now() - seen.moved > STALLED) {
          setFailed(true);
          stop();
        }
        return;
      }
      const time = made.currentTime;
      if (stretch && time >= stretch.until) {
        made.pause();
        made.volume = 1;
        finished(stretch.until - stretch.from);
        return;
      }
      if (stretch) {
        const rising = (time - (stretch.from - FADE / 2)) / (FADE / 2);
        const falling = (stretch.until - time) / FADE;
        made.volume = Math.max(0, Math.min(1, rising, falling));
      }
      if (time !== seen.time) {
        seen.time = time;
        seen.moved = Date.now();
      } else if (!seen.started && seen.source.startsWith('file') && Date.now() - seen.moved > STUCK_START) {
        if (seen.kicks >= 2) {
          setFailed(true);
          stop();
          return;
        }
        seen.kicks += 1;
        seen.moved = Date.now();
        seen.sought = false;
        setMode();
        made.replace(seen.source);
        if (!stretch) made.play();
      } else if (Date.now() - seen.moved > (seen.started ? STALLED : SLOW_START)) {
        setFailed(true);
        stop();
        return;
      }
      // Until the new ayah starts, the player still tells the place it was at in the one before.
      if (!seen.fresh && (time < 0.5 || Math.abs(time - seen.stale) > 0.05)) seen.fresh = true;
      if (!seen.fresh) return;
      if (time > 0) seen.started = true;
      const words = known.current?.[current.ayahs[current.index]];
      if (!words?.length) return;
      let at = -1;
      for (const [index, start] of words) {
        if (start > time) break;
        at = index;
      }
      show(at);
    };
    const playCurrent = () => {
      setMode();
      const current = plan.current;
      if (!current) return;
      setWaiting(false);
      setNow(current.ayahs[current.index]);
      setIndex(current.index);
      show(null);
      seen.moved = Date.now();
      seen.stale = made.currentTime;
      seen.fresh = false;
      seen.started = false;
      seen.source = ayahAudioSource(
        current.reciter,
        current.surahs?.[current.index] ?? current.surah,
        current.ayahs[current.index],
      );
      seen.kicks = 0;
      seen.sought = false;
      made.volume = current.stretch ? 0 : 1;
      made.replace(seen.source);
      if (!current.stretch) made.play();
      if (!ticker) ticker = setInterval(follow, TICK);
    };
    const advance = () => {
      const current = plan.current;
      if (!current) return;
      if (current.left > 1) {
        current.left -= 1;
      } else if (current.index + 1 < current.ayahs.length) {
        heard.current?.onAyahEnd?.(current.index);
        current.index += 1;
        current.left = current.repeat;
      } else {
        heard.current?.onAyahEnd?.(current.index);
        stop();
        heard.current?.onEnd?.();
        return;
      }
      playCurrent();
    };

    const subscription = made.addListener('playbackStatusUpdate', (status) => {
      if (!plan.current) return;
      if (status.error) {
        setFailed(true);
        stop();
        return;
      }
      if (status.didJustFinish) finished(status.duration || 0);
    });

    control.current = {
      start: (next) => {
        clearTimer();
        setFailed(false);
        setPausing(next.gap);
        plan.current = next;
        playCurrent();
      },
      stop,
    };

    // iOS pauses the sound when the app is left, and would carry on by itself on coming back.
    const leaving = AppState.addEventListener('change', (state) => {
      if (state === 'background' && plan.current) stop();
    });

    return () => {
      clearTimer();
      if (ticker) clearInterval(ticker);
      plan.current = null;
      leaving.remove();
      subscription.remove();
      made.remove();
      player.current = null;
    };
  }, []);

  return {
    /** The ayah being played, or waited after. */
    now,
    /** In the silence after an ayah, for reciting it back. */
    waiting,
    failed,
    /** Playing with a silence after each ayah. */
    pausing,
    /** The word being recited, by its place in the ayah: -1 before the first, null when it is not known. */
    word,
    play: (reciter: ReciterId, surah: number, ayahs: number[], repeat: number, gap: boolean) => {
      if (ayahs.length > 0) control.current.start({ reciter, surah, ayahs, index: 0, left: repeat, repeat, gap });
    },
    /** Plays a stretch of one ayah's recording once, between two times in seconds. */
    playStretch: (reciter: ReciterId, surah: number, ayah: number, from: number, until: number) => {
      control.current.start({ reciter, surah, ayahs: [ayah], index: 0, left: 1, repeat: 1, gap: false, stretch: { from, until } });
    },
    /** The place in the list of the ayah being played. */
    index,
    /** Plays ayahs that may be of different surahs, each once. */
    playList: (reciter: ReciterId, items: { surah: number; ayah: number }[]) => {
      if (items.length === 0) return;
      control.current.start({
        reciter,
        surah: items[0].surah,
        ayahs: items.map((item) => item.ayah),
        surahs: items.map((item) => item.surah),
        index: 0,
        left: 1,
        repeat: 1,
        gap: false,
      });
    },
    stop: () => control.current.stop(),
  };
}
