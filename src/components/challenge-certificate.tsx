import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Spacing } from '@/constants/theme';

const PAPER = '#FBF6E9';
const INK = '#1F3B2F';
const MUTED = '#5E6F66';
const GOLD = '#C9A227';

function EightPointStar({ size }: Readonly<{ size: number }>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M15 15h70v70H15z" fill={GOLD} />
      <Path d="M50 0.5 99.5 50 50 99.5 0.5 50z" fill={GOLD} />
      <Circle cx={50} cy={50} r={24} fill={PAPER} />
      <Path d="M39 51l8 8 15-17" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChallengeCertificate({
  name,
  title,
  daysHit,
  daysScheduled,
  date,
}: Readonly<{ name: string; title: string; daysHit: number; daysScheduled: number; date?: string | null }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.paper}>
      <View style={styles.frame}>
        <EightPointStar size={56} />
        <ThemedText style={styles.heading}>{t('certificate.heading')}</ThemedText>
        <ThemedText style={styles.small}>{t('certificate.certifies')}</ThemedText>
        <ThemedText style={styles.name} numberOfLines={2}>{name}</ThemedText>
        <View style={styles.rule} />
        <ThemedText style={styles.small}>{t('certificate.completed')}</ThemedText>
        <ThemedText style={styles.title} numberOfLines={3}>{title}</ThemedText>
        <ThemedText style={styles.small}>
          {t('certificate.days', { hit: daysHit, scheduled: daysScheduled })}
          {date ? ` · ${date}` : ''}
        </ThemedText>
        <ThemedText style={styles.dua}>{t('certificate.dua')}</ThemedText>
        <ThemedText style={styles.brand}>Muhasaba</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    backgroundColor: PAPER,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  frame: {
    borderWidth: 2,
    borderColor: GOLD,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  heading: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: FontSizes.lg * 1.4,
    color: INK,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  small: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    lineHeight: FontSizes.xs * 1.6,
    color: MUTED,
    textAlign: 'center',
  },
  name: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    lineHeight: FontSizes.xl * 1.4,
    color: INK,
    textAlign: 'center',
  },
  rule: {
    width: 120,
    height: 1,
    backgroundColor: GOLD,
    marginBottom: Spacing.xs,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    lineHeight: FontSizes.md * 1.5,
    color: INK,
    textAlign: 'center',
  },
  dua: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: FontSizes.sm * 1.6,
    color: INK,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  brand: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: GOLD,
    letterSpacing: 2,
    marginTop: Spacing.xs,
  },
});
