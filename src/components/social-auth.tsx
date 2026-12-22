import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { getApiError } from "@/lib/api-error";
import { API_URL } from "@/lib/api-url";

import { ThemedText } from "./themed-text";

const SOCIAL_ICONS = {
  google: require("@/assets/images/google-icon.png"),
  facebook: require("@/assets/images/facebook-icon.png"),
};

const AUTH_BASE_URL = API_URL;

type AppleModules = {
  Apple: typeof import("expo-apple-authentication");
  Crypto: typeof import("expo-crypto");
};

// Loaded on demand: a build made before these native modules were added throws on
// import, and that must hide the button, not break the sign-in screen.
function loadAppleModules(): AppleModules | null {
  if (Platform.OS !== "ios") return null;
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    return {
      Apple: require("expo-apple-authentication"),
      Crypto: require("expo-crypto"),
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
  } catch {
    return null;
  }
}

function useAppleSignIn() {
  const [modules, setModules] = useState<AppleModules | null>(null);
  useEffect(() => {
    const loaded = loadAppleModules();
    if (!loaded) return;
    loaded.Apple.isAvailableAsync()
      .then((available) => setModules(available ? loaded : null))
      .catch(() => {});
  }, []);
  return modules;
}

type Provider = "google" | "facebook";

export type SocialAuthTokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  onboarding_completed: boolean;
};

type SocialAuthProps = {
  onSuccess: (tokens: SocialAuthTokens) => void;
  onError?: (error: string) => void;
};

type SocialButtonProps = {
  icon: Provider;
  label: string;
  onPress: () => void;
  loading: boolean;
  disabled: boolean;
};

function SocialButton({
  icon,
  label,
  onPress,
  loading,
  disabled,
}: Readonly<SocialButtonProps>) {
  return (
    <Pressable
      style={[styles.socialBtn, disabled && !loading && styles.dimmed]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={Palette.white} style={styles.socialIcon} />
      ) : (
        <Image
          source={SOCIAL_ICONS[icon]}
          style={styles.socialIcon}
          resizeMode="contain"
        />
      )}
      <ThemedText style={styles.socialLabel}>{label}</ThemedText>
    </Pressable>
  );
}

export function SocialAuth({ onSuccess, onError }: Readonly<SocialAuthProps>) {
  const { t } = useTranslation();
  const apple = useAppleSignIn();
  const [busy, setBusy] = useState<Provider | "apple" | null>(null);

  async function run(who: Provider | "apple", work: () => Promise<void>) {
    if (busy) return;
    setBusy(who);
    try {
      await work();
    } catch {
      onError?.("common.error");
    } finally {
      setBusy(null);
    }
  }

  async function signInWithApple({ Apple, Crypto }: AppleModules) {
    try {
      // Apple gets the hash and the server gets the original, so a token taken from
      // somewhere else can't be replayed.
      const nonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        nonce,
      );
      const credential = await Apple.signInAsync({
        requestedScopes: [
          Apple.AppleAuthenticationScope.FULL_NAME,
          Apple.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) {
        onError?.("errors.invalidAppleToken");
        return;
      }
      const { data } = await api.post<SocialAuthTokens>("/auth/apple", {
        identity_token: credential.identityToken,
        nonce,
        // Lets the server revoke Apple's token if the account is later deleted.
        ...(credential.authorizationCode ? { authorization_code: credential.authorizationCode } : {}),
        // Apple only shares the name the first time someone signs in.
        ...(credential.fullName?.givenName ? { first_name: credential.fullName.givenName } : {}),
        ...(credential.fullName?.familyName ? { last_name: credential.fullName.familyName } : {}),
      });
      onSuccess(data);
    } catch (error) {
      if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
      onError?.(getApiError(error));
    }
  }

  async function open(provider: Provider) {
    const { oauthUrl } = await fetch(
      `${AUTH_BASE_URL}/social-login/start?provider=${provider}`,
    ).then((r) => r.json());

    // Use bare scheme so both muhasaba://auth/callback and muhasaba://social-login are caught
    const result = await WebBrowser.openAuthSessionAsync(
      `${oauthUrl}`,
      Linking.createURL(""),
    );

    if (result.type !== "success") return;

    const { queryParams } = Linking.parse(result.url);
    const success = queryParams?.success === "true";

    if (!success) {
      const raw = (queryParams?.error as string) ?? '';
      if (raw.toLowerCase().includes('cancel')) return;
      const key = raw.includes('duplicate key') || raw.includes('E11000')
        ? 'auth.emailAlreadyExists'
        : 'common.error';
      onError?.(key);
      return;
    }

    const access_token = queryParams?.access_token as string | undefined;
    const refresh_token = queryParams?.refresh_token as string | undefined;
    const expires_in = Number(queryParams?.expires_in ?? 900);
    const onboarding_completed = queryParams?.onboarding_completed === "true";

    if (access_token && refresh_token) {
      onSuccess({
        access_token,
        refresh_token,
        expires_in,
        onboarding_completed,
      });
    } else {
      onError?.("auth/missingTokens");
    }
  }

  return (
    <>
      {apple ? (
        <View
          style={busy ? styles.dimmed : null}
          pointerEvents={busy ? "none" : "auto"}
        >
          <apple.Apple.AppleAuthenticationButton
            buttonType={apple.Apple.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={apple.Apple.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={BorderRadius.lg}
            style={styles.appleBtn}
            onPress={() => {
              void run("apple", () => signInWithApple(apple));
            }}
          />
        </View>
      ) : null}
      <SocialButton
        icon="google"
        label={t("auth.continueWithGoogle")}
        onPress={() => {
          void run("google", () => open("google"));
        }}
        loading={busy === "google"}
        disabled={busy !== null}
      />
      <SocialButton
        icon="facebook"
        label={t("auth.continueWithFacebook")}
        onPress={() => {
          void run("facebook", () => open("facebook"));
        }}
        loading={busy === "facebook"}
        disabled={busy !== null}
      />
    </>
  );
}

const styles = StyleSheet.create({
  socialBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
    backgroundColor: Palette.primaryShade1,
    height: 52,
  },
  appleBtn: {
    height: 52,
  },
  dimmed: {
    opacity: 0.5,
  },
  socialIcon: {
    width: 20,
    height: 20,
  },
  socialLabel: {
    color: Palette.white,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
  },
});
