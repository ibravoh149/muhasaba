import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { ChallengeNotFound } from '@/components/challenge-not-found';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useChallengeByCode } from '@/hooks/use-challenges';
import { toJoinCode } from '@/lib/join-code';
import { rememberJoinCode } from '@/lib/pending-join';

// Where share links land: muhasaba://join/123456 (or the web link once universal
// links are set up). Looks the code up and opens the challenge.
export default function JoinByCodeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { accessToken, isLoading } = useAuth();
  const joinCode = toJoinCode(code);
  const valid = !!joinCode;
  const lookup = useChallengeByCode(accessToken ? joinCode : undefined);
  const challengeId = lookup.data?.id;

  useEffect(() => {
    if (challengeId) {
      router.replace({ pathname: '/(screens)/challenge-detail', params: { id: challengeId } });
    }
  }, [challengeId, router]);

  // Signed out: keep the code so the challenge opens after they sign in.
  const signedOut = !isLoading && !accessToken;
  useEffect(() => {
    if (signedOut && joinCode) rememberJoinCode(joinCode).catch(() => {});
  }, [signedOut, joinCode]);

  if (signedOut) return <Redirect href="/" />;

  const notFound = !valid || lookup.isError || (lookup.isFetched && !lookup.data);
  if (!notFound) {
    return (
      <View style={styles.root}>
        <ActivityIndicator color={Palette.primary} />
      </View>
    );
  }

  return (
    <ChallengeNotFound
      icon="link-outline"
      title={t('joinLink.notFoundTitle')}
      body={t('joinLink.notFoundBody')}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
