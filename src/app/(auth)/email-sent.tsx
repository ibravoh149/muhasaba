import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useLocalSearchParams, useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { AuthBackground } from "@/components/auth-background";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { api } from "@/lib/api";
import { getApiError } from "@/lib/api-error";
import { flipInRtl } from "@/lib/rtl";

const RESEND_WAIT_S = 60;

export default function EmailSentScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { email, type, sent } = useLocalSearchParams<{
    email: string;
    type: 'verify' | 'reset';
    sent?: string;
  }>();
  const isVerify = type === 'verify';
  const [notSent, setNotSent] = useState(isVerify && sent === '0');
  const [sending, setSending] = useState(false);
  const [waitLeft, setWaitLeft] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (waitLeft <= 0) return;
    const id = setTimeout(() => setWaitLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [waitLeft]);

  async function resend() {
    setSending(true);
    setNotice(null);
    try {
      await api.post(isVerify ? "/auth/resend-token" : "/auth/request-password-reset", { email });
      setNotice(t("auth.emailResent"));
      setNotSent(false);
      setWaitLeft(RESEND_WAIT_S);
    } catch (e) {
      setNotice(t(getApiError(e) as never));
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthBackground variant="center">
      <View style={styles.inner}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"))}
          style={styles.back}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={24} color={Palette.white} style={flipInRtl} />
        </Pressable>

        <View style={styles.content}>
          <View style={styles.heading}>
            <ThemedText type="subtitle" style={styles.title}>
              {t(notSent ? "auth.emailNotSentTitle" : "auth.checkYourEmail")}
            </ThemedText>
            <ThemedText style={styles.subtitle}>
              {t(notSent ? "auth.emailNotSentTo" : isVerify ? "auth.verificationEmailSentTo" : "auth.emailSentTo")}
            </ThemedText>
            {email ? (
              <ThemedText style={styles.emailDisplay}>{email}</ThemedText>
            ) : null}
          </View>
          <ThemedText style={styles.subtitle}>
            {t(notSent ? "auth.emailNotSentInstructions" : isVerify ? "auth.verificationInstructions" : "auth.emailSentInstructions")}
          </ThemedText>

          <View style={styles.heading}>
            {notSent ? null : <ThemedText style={styles.hint}>{t("auth.didntReceive")}</ThemedText>}
            {notice ? <ThemedText style={styles.notice}>{notice}</ThemedText> : null}
          </View>

          <View style={styles.actions}>
            <View style={styles.actions}>
              {notSent ? null : (
                <ThemedButton
                  label={t("auth.openEmailApp")}
                  onPress={() => Linking.openURL("mailto:")}
                />
              )}
              {email ? (
                <ThemedButton
                  variant={notSent ? "primary" : "secondary"}
                  label={waitLeft > 0 ? t("auth.resendIn", { seconds: waitLeft }) : t("auth.resendEmail")}
                  onPress={resend}
                  loading={sending}
                  disabled={waitLeft > 0}
                />
              ) : null}
            </View>

            <View style={styles.linkRow}>
              <ThemedText style={styles.linkText}>
                {t(isVerify ? "auth.alreadyVerified" : "auth.rememberPassword")}
              </ThemedText>
              <Pressable
                onPress={() => router.replace("/(auth)/login")}
                hitSlop={8}
              >
                <ThemedText style={styles.link}>{t("auth.logIn")}</ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  inner: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  back: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
    alignSelf: "flex-start",
    marginTop: Spacing.xxl,
  },

  content: {
    gap: Spacing.lg,
    flex: 1,
    justifyContent: "space-between",
    marginTop: Spacing.xxl,
  },
  heading: {
    gap: Spacing.sm,
  },
  title: {
    fontSize: FontSizes.xl,
    textAlign: "center",
  },
  subtitle: {
    color: Palette.base400,
    lineHeight: LineHeights.sm * 1.6,
    fontSize: FontSizes.md,
    textAlign: "center",
  },
  emailDisplay: {
    color: Palette.white,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    textAlign: "center",
  },
  hint: {
    color: Palette.base500,
    fontSize: FontSizes.md,
    lineHeight: LineHeights.xs * 1.6,
    textAlign: "center",
  },
  notice: {
    color: Palette.white,
    fontSize: FontSizes.md,
    textAlign: "center",
  },
  actions: {
    gap: Spacing.sm,
  },
  linkRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  linkText: {
    color: Palette.base400,
    fontSize: FontSizes.md,
  },
  link: {
    color: Palette.accent,
    fontSize: FontSizes.md,
    fontFamily: Fonts.semiBold,
  },
});
