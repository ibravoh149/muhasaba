import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { AuthBackground } from '@/components/auth-background';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { getApiError } from '@/lib/api-error';

type VerifyResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  onboarding_completed: boolean;
};

export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { signIn } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      router.replace('/(auth)/login');
      return;
    }

    async function verify() {
      try {
        const { data } = await api.post<VerifyResponse>('/auth/verify-token', { token });
        await signIn(data.access_token, data.refresh_token);
        router.replace(data.onboarding_completed ? '/(tabs)' : '/(setup)');
      } catch (e) {
        setFailure(getApiError(e));
      }
    }

    void verify();
  }, [token, signIn, router]);

  return (
    <AuthBackground>
      <View style={styles.center}>
        {failure ? (
          <>
            <ThemedText style={styles.title}>{t('auth.verifyFailedTitle')}</ThemedText>
            <ThemedText style={styles.body}>
              {failure === 'common.error' ? t('auth.verifyFailedBody') : t(failure as never)}
            </ThemedText>
            <ThemedButton label={t('auth.backToSignIn')} onPress={() => router.replace('/(auth)/login')} />
          </>
        ) : (
          <ActivityIndicator size="large" color={Palette.accent} />
        )}
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
});
