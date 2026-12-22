import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import * as SecureStore from 'expo-secure-store';

import { isAxiosError } from 'axios';

import { useLanguage } from '@/context/language';
import { isSupportedLanguage, SupportedLanguage } from '@/i18n';
import { api, isSessionRejected, PENDING_ACCESS_TOKEN, REFRESH_TOKEN_KEY, refreshTokens, setAccessToken, setOnUnauthorized } from '@/lib/api';
import { clearStreamedBooks } from '@/lib/book-downloads';
import { setReachable } from '@/lib/connection';
import { unregisterPushToken } from '@/lib/notifications';
import { clearPendingCheckins } from '@/lib/pending-checkins';
import { clearPendingLogs } from '@/lib/pending-logs';
import { QUERY_CACHE_KEY, queryClient } from '@/lib/query-client';
import type { ProfileResponse } from '@/types/user';

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
  phone: string | null;
  has_activity: boolean;
};

function mapProfile(data: ProfileResponse): User {
  return {
    id: data.user_id ?? data._id,
    firstName: data.first_name,
    lastName: data.last_name,
    avatar: data.avatar?.replace(/^http:\/\//, 'https://') ?? null,
    phone: data.phone,
    has_activity: data.has_activity ?? false,
  };
}

type FetchedProfile = { user: User; setupCompleted: boolean; locationSet: boolean; language: string | null };

async function fetchProfile(): Promise<FetchedProfile | null> {
  try {
    const { data } = await api.get<ProfileResponse>('/users/profile');
    return {
      user: mapProfile(data),
      setupCompleted: data.onboarding_completed,
      locationSet: !!data.location?.latitude,
      language: data.language ?? null,
    };
  } catch {
    return null;
  }
}

type AuthState = {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  // true when a stored session exists but the server was unreachable at startup.
  // distinct from RESTORE_FAILED (bad/missing token) — don't redirect to onboarding.
  isOffline: boolean;
  error: string | null;
  hasOnboarded: boolean;
  setupCompleted: boolean;
  locationSet: boolean;
};

type AuthAction =
  | { type: 'RESTORE_TOKEN'; accessToken: string; user?: User; hasOnboarded: boolean; setupCompleted: boolean; locationSet: boolean }
  | { type: 'RESTORE_FAILED'; hasOnboarded: boolean }
  | { type: 'RESTORE_OFFLINE'; hasOnboarded: boolean }
  | { type: 'RETRY_RESTORE' }
  | { type: 'SIGN_IN'; accessToken: string; user?: User; setupCompleted: boolean; locationSet: boolean }
  | { type: 'SIGN_IN_FAILURE'; error: string }
  | { type: 'FINISH_ONBOARDING' }
  | { type: 'COMPLETE_SETUP' }
  | { type: 'SET_LOCATION' }
  | { type: 'SIGN_OUT' };

type AuthContextValue = AuthState & {
  signIn: (accessToken: string, refreshToken: string, user?: User) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  saveSetup: () => Promise<void>;
  completeSetup: () => void;
  setLocationDone: () => void;
  retryRestore: () => Promise<void>;
};

const ONBOARDING_KEY = 'onboarding_complete';
const SESSION_KEY = 'session-snapshot-v1';

// What the app needs to open without the server: who is signed in and how far setup got.
type SessionSnapshot = { user: User; setupCompleted: boolean; locationSet: boolean };

function saveSnapshot(snapshot: SessionSnapshot) {
  AsyncStorage.setItem(SESSION_KEY, JSON.stringify(snapshot)).catch(() => {});
}

async function loadSnapshot(): Promise<SessionSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionSnapshot) : null;
  } catch {
    return null;
  }
}

export async function clearLocalData() {
  queryClient.clear();
  clearStreamedBooks();
  await Promise.all([
    AsyncStorage.removeItem(SESSION_KEY),
    // Removed directly as well: the saver only writes the emptied cache a moment later.
    AsyncStorage.removeItem(QUERY_CACHE_KEY),
    clearPendingLogs(),
    clearPendingCheckins(),
  ]).catch(() => {});
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isLoading: true,
  isOffline: false,
  error: null,
  hasOnboarded: false,
  setupCompleted: false,
  locationSet: false,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'RESTORE_TOKEN':
      return {
        ...state,
        accessToken: action.accessToken,
        user: action.user ?? null,
        hasOnboarded: action.hasOnboarded,
        setupCompleted: action.setupCompleted,
        locationSet: action.locationSet,
        isLoading: false,
        isOffline: false,
      };
    case 'RESTORE_FAILED':
      return { ...initialState, hasOnboarded: action.hasOnboarded, isLoading: false };
    case 'RESTORE_OFFLINE':
      return { ...initialState, hasOnboarded: action.hasOnboarded, isLoading: false, isOffline: true };
    case 'RETRY_RESTORE':
      return { ...state, isLoading: true, isOffline: false };
    case 'SIGN_IN':
      return { ...state, user: action.user ?? null, accessToken: action.accessToken, setupCompleted: action.setupCompleted, locationSet: action.locationSet, isLoading: false, error: null, isOffline: false };
    case 'SIGN_IN_FAILURE':
      return { ...state, isLoading: false, error: action.error };
    case 'FINISH_ONBOARDING':
      return { ...state, hasOnboarded: true };
    case 'COMPLETE_SETUP':
      return { ...state, setupCompleted: true };
    case 'SET_LOCATION':
      return { ...state, locationSet: true };
    case 'SIGN_OUT':
      return { ...initialState, hasOnboarded: state.hasOnboarded, isLoading: false };
  }
}

async function saveRefreshToken(token: string) {
  if (Platform.OS === 'web') return;
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

async function deleteRefreshToken() {
  if (Platform.OS === 'web') return;
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

async function loadRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const { language, setLanguage } = useLanguage();

  // Refs so restoreSession/signIn (memoized with [] deps) always see the latest values
  const languageRef = useRef<SupportedLanguage>(language);
  const setLanguageRef = useRef(setLanguage);
  useEffect(() => {
    languageRef.current = language;
    setLanguageRef.current = setLanguage;
  });

  useEffect(() => {
    setOnUnauthorized(() => {
      deleteRefreshToken().catch(() => {});
      void clearLocalData();
      dispatch({ type: 'SIGN_OUT' });
    });
  }, []);

  useEffect(() => {
    setAccessToken(state.accessToken);
  }, [state.accessToken]);

  useEffect(() => {
    if (!state.accessToken || !state.user) return;
    saveSnapshot({ user: state.user, setupCompleted: state.setupCompleted, locationSet: state.locationSet });
  }, [state.accessToken, state.user, state.setupCompleted, state.locationSet]);

  const restoreSession = useCallback(async () => {
    // ── Step 1: local reads — no network involved, never throw for connectivity ──
    const [refreshToken, onboarded] = await Promise.all([
      loadRefreshToken(),
      AsyncStorage.getItem(ONBOARDING_KEY),
    ]);
    const hasOnboarded = onboarded === 'true';

    if (!refreshToken) {
      dispatch({ type: 'RESTORE_FAILED', hasOnboarded });
      return;
    }

    // ── Step 2: network — may fail independently of token validity ──
    try {
      const tokens = await refreshTokens(refreshToken);
      setAccessToken(tokens.access_token);
      await saveRefreshToken(tokens.refresh_token);
      const profile = await fetchProfile();

      if (profile?.language && isSupportedLanguage(profile.language)) {
        // Backend has a language — apply it while splash is still showing
        await setLanguageRef.current(profile.language);
      } else if (profile && !profile.language) {
        // Authenticated user with no language set (e.g. social auth) — push local pref to backend
        api.patch('/users/profile', {
          first_name: profile.user.firstName,
          last_name: profile.user.lastName,
          language: languageRef.current,
        }).catch(() => {});
      }

      dispatch({
        type: 'RESTORE_TOKEN',
        accessToken: tokens.access_token,
        user: profile?.user,
        hasOnboarded,
        setupCompleted: profile?.setupCompleted ?? false,
        locationSet: profile?.locationSet ?? false,
      });
    } catch (error) {
      if (!isSessionRejected(error)) {
        // No answer, or the server is failing: neither says the session is bad.
        if (isAxiosError(error) && !error.response) setReachable(false);
        const snapshot = await loadSnapshot();
        if (snapshot?.setupCompleted) {
          // Server unreachable, but this phone knows the account: open with saved data.
          dispatch({
            type: 'RESTORE_TOKEN',
            accessToken: PENDING_ACCESS_TOKEN,
            user: snapshot.user,
            hasOnboarded,
            setupCompleted: true,
            locationSet: snapshot.locationSet,
          });
        } else {
          dispatch({ type: 'RESTORE_OFFLINE', hasOnboarded });
        }
      } else {
        // The server refused the saved session: clear it and require re-login
        await clearLocalData();
        await deleteRefreshToken();
        dispatch({ type: 'RESTORE_FAILED', hasOnboarded });
      }
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signIn: async (accessToken, refreshToken, user) => {
        setAccessToken(accessToken);
        await saveRefreshToken(refreshToken);
        const profile = await fetchProfile();

        if (profile?.language && isSupportedLanguage(profile.language)) {
          setLanguageRef.current(profile.language).catch(() => {});
        } else if (profile && !profile.language) {
          api.patch('/users/profile', {
            first_name: profile.user.firstName,
            last_name: profile.user.lastName,
            language: languageRef.current,
          }).catch(() => {});
        }

        dispatch({ type: 'SIGN_IN', accessToken, user: user ?? profile?.user, setupCompleted: profile?.setupCompleted ?? false, locationSet: profile?.locationSet ?? false });
      },
      signOut: async () => {
        await unregisterPushToken().catch(() => {});
        try {
          await api.post('/auth/logout');
        } catch {
          // best-effort — clear local state regardless
        }
        await deleteRefreshToken();
        await clearLocalData();
        dispatch({ type: 'SIGN_OUT' });
      },
      completeOnboarding: async () => {
        await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
        dispatch({ type: 'FINISH_ONBOARDING' });
      },
      saveSetup: async () => {
        await api.patch('/users/onboarding/complete');
      },
      completeSetup: () => {
        dispatch({ type: 'COMPLETE_SETUP' });
      },
      setLocationDone: () => {
        dispatch({ type: 'SET_LOCATION' });
      },
      retryRestore: async () => {
        dispatch({ type: 'RETRY_RESTORE' });
        await restoreSession();
      },
    }),
    [state, restoreSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
