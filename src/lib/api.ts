import * as SecureStore from "expo-secure-store";

import axios from "axios";

import i18n from "@/i18n";

import { API_URL } from "./api-url";
import { setReachable } from "./connection";

const BASE_URL = API_URL;
export const REFRESH_TOKEN_KEY = "refresh_token";
/** Stands in for the access token when the app starts offline with a saved session. */
export const PENDING_ACCESS_TOKEN = "pending";

let _accessToken: string | null = null;
let _onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  _accessToken = token;
}

export function setOnUnauthorized(cb: () => void) {
  _onUnauthorized = cb;
}

export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  onboarding_completed: boolean;
};

// Used by auth context to refresh without triggering the response interceptor
export async function refreshTokens(
  refreshToken: string,
): Promise<TokenResponse> {
  const { data } = await axios.post<TokenResponse>(
    `${BASE_URL}/auth/refresh`,
    { refresh_token: refreshToken },
    { timeout: 15_000 },
  );
  return data;
}

/** True only when the server itself says the session is no longer valid. A busy or failing server says nothing about it. */
export function isSessionRejected(error: unknown): boolean {
  if (error instanceof SessionExpiredError) return true;
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === 401 || status === 403;
}

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use(async (config) => {
  if (_accessToken === PENDING_ACCESS_TOKEN) {
    // Opened without a connection: get a real token before the first request that can.
    try {
      await refreshAccessToken();
    } catch (error) {
      if (error instanceof SessionExpiredError) _onUnauthorized?.();
    }
    if (_accessToken === PENDING_ACCESS_TOKEN) {
      // Still no real token: sending the request unsigned would only earn a 401. Failing it
      // like a lost connection lets whoever asked keep the work and try again later.
      throw new axios.AxiosError("No session yet", "ERR_NO_SESSION_YET", config);
    }
  }
  if (_accessToken && _accessToken !== PENDING_ACCESS_TOKEN) {
    config.headers.Authorization = `Bearer ${_accessToken}`;
  }
  config.headers['Accept-Language'] = i18n.language;
  return config;
});

// One refresh at a time: the server swaps the refresh token on every use, so parallel
// refreshes would all but the first be rejected and sign the user out.
let _refreshing: Promise<string> | null = null;

export function refreshAccessToken(): Promise<string> {
  _refreshing ??= (async () => {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!refreshToken) throw new SessionExpiredError();
    try {
      const data = await refreshTokens(refreshToken);
      setAccessToken(data.access_token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, data.refresh_token);
      return data.access_token;
    } catch (error) {
      // Only a rejection from the server ends the session; being offline or a server fault does not.
      if (isSessionRejected(error)) throw new SessionExpiredError();
      throw error;
    }
  })().finally(() => {
    _refreshing = null;
  });
  return _refreshing;
}

class SessionExpiredError extends Error {}

// A 401 from these means wrong credentials or a bad token, not an expired session.
const isAuthRoute = (url?: string) => !!url && url.startsWith("/auth/");

api.interceptors.response.use(
  (res) => {
    setReachable(true);
    return res;
  },
  async (error) => {
    const original = error.config;
    // Any answer, even an error, means the server is there; none at all means we are cut off.
    if (error.response) setReachable(true);
    else if (error.code === "ERR_NETWORK") setReachable(false);

    if (error.response?.status === 401 && original && !original._retry && !isAuthRoute(original.url)) {
      original._retry = true;
      try {
        const accessToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        if (refreshError instanceof SessionExpiredError) _onUnauthorized?.();
      }
    }

    return Promise.reject(error);
  },
);
