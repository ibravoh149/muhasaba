import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { requireOptionalNativeModule } from 'expo';
import { Directory, Paths } from 'expo-file-system';

import type { AyahRange } from '@/lib/surahs';

// An app build made before voice was added has no listener in it: the screen then goes
// without, instead of failing when the package is loaded.
const voice = requireOptionalNativeModule('Tilawa')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('react-native-tilawa') as typeof import('react-native-tilawa'))
  : null;

export const VOICE_AVAILABLE = voice !== null;

// About what the listener's two files weigh together.
const LISTENER_BYTES = 33_000_000;
// How many words on from the last one a place the listener is unsure of may be.
const AHEAD = 4;

/** A word the listener thinks was said wrong, left out or added: the ayah and the word's place in it, from 0. */
export type VoiceMark = {
  ayah: number;
  word: number;
  kind: 'wrong' | 'skipped' | 'added' | 'jumped';
  /** The listener has settled on it, and is no longer only suspecting it. */
  sure: boolean;
};

const KINDS: Record<string, VoiceMark['kind'] | undefined> = {
  wrong_word: 'wrong',
  omitted_word: 'skipped',
  added_word: 'added',
  skipped_passage: 'jumped',
};

export type Recitation = {
  /** `getting`: the listener is being downloaded or loaded. */
  status: 'off' | 'getting' | 'listening' | 'failed' | 'denied';
  /** How far the download is, 0 to 1, while there is one. */
  progress: number | null;
  /** The word heard last: its ayah and its place in it, from 0. Null until the reciter is found. */
  at: { ayah: number; word: number } | null;
  /** The words heard so far, by ayah: their places in it, from 0. They stay after listening ends. */
  heard: Readonly<Record<number, readonly number[]>>;
  marks: VoiceMark[];
  /** What is being recited is from somewhere else in the Qur'an, not this range. */
  elsewhere: boolean;
  /** How many words the listener counts in an ayah, or 0 when it is not known. */
  wordsIn: (ayah: number) => number;
  /** How loud the microphone hears, in dBFS, while listening. */
  level: number | null;
  start: () => void;
  stop: () => void;
  /** Forgets what was heard and listens from the start again. */
  restart: () => void;
  /** Forgets what was heard. */
  clear: () => void;
  /** The listener's files are on this phone. */
  onPhone: boolean;
  /** Takes the listener's files off this phone: it is fetched again the next time it is asked for. */
  remove: () => void;
  /** Asks for the microphone, and tells whether it may be used. */
  permit: () => Promise<boolean>;
  /** For testing without a microphone: listens to a WAV file on the phone as if it were recited. */
  startFile: (uri: string) => void;
};

const OFF: Recitation = {
  status: 'off',
  progress: null,
  at: null,
  heard: {},
  marks: [],
  elsewhere: false,
  wordsIn: () => 0,
  level: null,
  start: () => {},
  stop: () => {},
  restart: () => {},
  clear: () => {},
  onPhone: false,
  remove: () => {},
  permit: async () => false,
  startFile: () => {},
};

function useNoRecitation(_range: AyahRange | null, _narrow?: boolean): Recitation {
  return OFF;
}

/**
 * Listens to the range being recited from memory, on the phone, and tells where the reciter is.
 * The listener (about 33 MB) is fetched the first time it is asked for, then kept.
 */
/**
 * `narrow`: only this range is expected, so when what is said could be several places, the one in
 * the range is taken.
 */
function useVoiceRecitation(range: AyahRange | null, narrow = false): Recitation {
  const lib = voice!;
  const [wanted, setWanted] = useState(false);
  // Once asked for, the listener stays loaded while the screen is open: loading it takes seconds.
  const [loaded, setLoaded] = useState(false);
  const model = lib.useTilawaModel({ tier: 'lite', telemetry: false, withText: true, enabled: loaded });
  const take = lib.useMemorizationSession(model.tilawa, {
    surah: range?.surah ?? 1,
    fromAyah: range?.from ?? 1,
    toAyah: range?.to ?? 1,
  });
  const [denied, setDenied] = useState(false);

  const ready = model.status === 'ready';
  const { startListening, stop: stopListening, status: takeStatus } = take;
  // The microphone opens as soon as the listener is ready, and once only for each tap.
  const { reset: resetTake } = take;
  useEffect(() => {
    // Asked for again while the last listening was still closing: it starts once that has ended.
    if (wanted && ready && takeStatus === 'ended') resetTake();
    if (!wanted || !ready || takeStatus !== 'idle') return;
    let gone = false;
    lib
      .requestMicrophonePermissionsAsync()
      .then((permission) => {
        if (gone) return;
        if (permission.granted) return startListening();
        setDenied(true);
        setWanted(false);
      })
      .catch(() => {
        if (!gone) setWanted(false);
      });
    return () => {
      gone = true;
    };
  }, [lib, wanted, ready, takeStatus, startListening, resetTake]);

  useEffect(() => {
    const watching = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      setWanted(false);
      stopListening().catch(() => {});
    });
    return () => watching.remove();
  }, [stopListening]);

  // Only what the listener is sure it heard counts: it names the words it matched, and takes back
  // any it later finds were said somewhere else.
  const position = take.position;
  const text = model.text;
  const [seen, setSeen] = useState<{
    position: typeof position;
    at: Recitation['at'];
    heard: Record<number, number[]>;
    elsewhere: boolean;
  }>({ position: null, at: null, heard: {}, elsewhere: false });
  if (position !== seen.position) {
    // The listener finds the reciter anywhere in the Qur'an, not only in the range asked for.
    const within = (found: NonNullable<typeof position>['observed'][number]) =>
      !!range &&
      found.word.surah === range.surah &&
      found.span.start.surah === range.surah &&
      found.span.start.ayah >= range.from &&
      found.word.ayah <= range.to;
    const sure = position?.state === 'locked';
    // A place the listener is not sure of is taken only when it is a few words on from the last one:
    // a guess further ahead would count words that have not been said yet.
    const near = (found: NonNullable<typeof position>['observed'][number]) => {
      const last = seen.at;
      if (!last) return found.word.ayah === range?.from && found.word.word <= AHEAD;
      if (found.word.ayah === last.ayah) return found.word.word - 1 <= last.word + AHEAD;
      return found.word.ayah === last.ayah + 1 && found.word.word <= AHEAD;
    };
    const best =
      (narrow && (sure || position?.state === 'ambiguous')
        ? position.observed.find((found) => within(found) && (sure || near(found)))
        : undefined) ?? (sure ? position.observed[0] : undefined);
    const inRange = !!best && within(best);
    if (!position || !best || !range) {
      setSeen({ ...seen, position });
    } else if (!inRange) {
      setSeen({ ...seen, position, at: null, elsewhere: true });
    } else {
      const heard = { ...seen.heard };
      for (const word of position.withdrawn ?? []) {
        heard[word.ayah] = (heard[word.ayah] ?? []).filter((place) => place !== word.word - 1);
      }
      const { start } = best.span;
      for (let ayah = start.ayah; ayah <= best.word.ayah; ayah++) {
        const first = ayah === start.ayah ? start.word : 1;
        const last = ayah === best.word.ayah ? best.word.word : (text?.ayahWords(range.surah, ayah).length ?? 0);
        const places = new Set(heard[ayah]);
        for (let word = first; word <= last; word++) places.add(word - 1);
        heard[ayah] = [...places];
      }
      setSeen({ position, at: { ayah: best.word.ayah, word: best.word.word - 1 }, heard, elsewhere: false });
    }
  }

  // Development builds only: what the listener makes of the recitation, for reading in the bundler's log.
  const checks = take.checks;
  useEffect(() => {
    if (!__DEV__ || !position) return;
    const top = position.observed[0];
    console.log(
      '[voice]',
      (position.timeMs / 1000).toFixed(1),
      position.state,
      top ? `${top.word.surah}:${top.word.ayah}:${top.word.word} from ${top.span.start.ayah}:${top.span.start.word}` : '-',
      top ? `c${top.confidence.toFixed(2)} per${top.per.toFixed(2)}` : '',
      `others ${position.observed.length - 1}`,
    );
  }, [position]);
  useEffect(() => {
    if (!__DEV__ || checks.length === 0) return;
    const last = checks[checks.length - 1];
    console.log('[voice] check', last.errorClass, last.state, `${last.location.ayah}:${last.location.word}`, `of ${checks.length}`);
  }, [checks]);

  // Counts the removals, so what is on the phone is looked up again after each.
  const [removed, setRemoved] = useState(0);
  const onPhone = useMemo(() => {
    const kept = new Directory(Paths.document, 'tilawa');
    return kept.exists && kept.list().length > 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [removed, ready]);

  // The listener comes as two files: one figure for both, so the percent never starts again.
  const [fetched, setFetched] = useState<{
    progress: typeof model.progress;
    files: Record<string, { loaded: number; total: number }>;
  }>({ progress: null, files: {} });
  if (model.progress !== fetched.progress) {
    const step = model.progress;
    setFetched({
      progress: step,
      files:
        step?.stage === 'download' && !step.fromCache
          ? { ...fetched.files, [step.key ?? '']: { loaded: step.loaded, total: step.total } }
          : fetched.files,
    });
  }
  const parts = Object.values(fetched.files);
  const fetchedShare =
    parts.reduce((sum, file) => sum + file.loaded, 0) /
    Math.max(
      LISTENER_BYTES,
      parts.reduce((sum, file) => sum + file.total, 0),
    );

  const failed = model.status === 'error' || take.status === 'error';
  const listening = take.status === 'listening' || take.status === 'playing';
  return {
    status: denied ? 'denied' : failed ? 'failed' : listening ? 'listening' : wanted ? 'getting' : 'off',
    progress: wanted && model.progress?.stage === 'download' && parts.length > 0 ? Math.min(1, fetchedShare) : null,
    at: listening ? seen.at : null,
    heard: seen.heard,
    elsewhere: listening && seen.elsewhere,
    marks: take.checks
      .filter((check) => check.state === 'confirmed' || (check.state === 'suspected' && check.due))
      .filter((check) => !!range && check.location.surah === range.surah)
      .map((check) => ({
        ayah: check.location.ayah,
        word: check.location.word - 1,
        kind: KINDS[check.errorClass] ?? 'wrong',
        sure: check.state === 'confirmed',
      })),
    wordsIn: (ayah) => (range ? (model.text?.ayahWords(range.surah, ayah).length ?? 0) : 0),
    level: listening ? take.level : null,
    restart: () => {
      setSeen({ position, at: null, heard: {}, elsewhere: false });
      take.reset();
      setWanted(true);
    },
    clear: () => {
      setSeen({ position, at: null, heard: {}, elsewhere: false });
      take.reset();
    },
    start: () => {
      setDenied(false);
      setSeen({ position, at: null, heard: {}, elsewhere: false });
      setLoaded(true);
      if (failed) {
        take.reset();
        if (model.status === 'error') model.reload();
      } else if (take.status === 'ended') {
        take.reset();
      }
      setWanted(true);
    },
    stop: () => {
      setWanted(false);
      stopListening().catch(() => {});
    },
    onPhone,
    remove: () => {
      setWanted(false);
      setSeen({ position, at: null, heard: {}, elsewhere: false });
      take.reset();
      setLoaded(false);
      setFetched({ progress: model.progress, files: {} });
      lib
        .clearTilawaAssets()
        .catch(() => {})
        .finally(() => setRemoved((count) => count + 1));
    },
    permit: async () => {
      const allowed = await lib
        .requestMicrophonePermissionsAsync()
        .then((permission) => permission.granted)
        .catch(() => false);
      setDenied(!allowed);
      return allowed;
    },
    startFile: (uri) => {
      if (!ready) return;
      setSeen({ position, at: null, heard: {}, elsewhere: false });
      take.reset();
      take.startWav(uri, { realtime: true }).catch(() => {});
    },
  };
}

export const useRecitation = VOICE_AVAILABLE ? useVoiceRecitation : useNoRecitation;
