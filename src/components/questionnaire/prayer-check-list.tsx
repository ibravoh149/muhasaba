import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const PRAYER_ICONS: Record<string, string> = {
  // Fard
  fajr:               'weather-sunset-up',
  duhr:               'weather-sunny',
  dhuhr:              'weather-sunny',
  asr:                'weather-partly-cloudy',
  maghrib:            'weather-sunset',
  isha:               'weather-night',
  // Nawafil
  sunnah_fajr:        'star-crescent',
  sunnah_duhr_before: 'white-balance-sunny',
  sunnah_duhr_after:  'weather-sunny',
  sunnah_asr:         'weather-partly-cloudy',
  sunnah_asr_after:   'weather-cloudy',
  sunnah_maghrib:     'weather-sunset',
  sunnah_isha_before: 'moon-waxing-crescent',
  sunnah_isha_after:  'weather-night',
  witr:               'star-four-points',
};

export function PrayerCheckList({
  sectionTitle,
  sectionSubtitle,
  prayers,
  selected,
  onToggle,
  noneSelected,
  onNoneToggle,
}: Readonly<{
  sectionTitle?: string;
  sectionSubtitle?: string;
  prayers: readonly string[];
  selected: Set<string>;
  onToggle: (key: string) => void;
  noneSelected?: boolean;
  onNoneToggle?: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.section}>
      {(sectionTitle || sectionSubtitle) && (
        <View style={styles.sectionHeader}>
          {sectionTitle && <ThemedText style={styles.sectionTitle}>{sectionTitle}</ThemedText>}
          {sectionSubtitle && <ThemedText style={styles.sectionSubtitle}>{sectionSubtitle}</ThemedText>}
        </View>
      )}

      <View style={styles.card}>
        {prayers.map((key, index) => {
          const iconName = PRAYER_ICONS[key];
          const subtitle = iconName
            ? t(`questionnaire.prayerSubtitles.${key}`, { defaultValue: '' })
            : '';

          return (
            <View key={key}>
              {index > 0 && <View style={styles.divider} />}
              <SelectOption
                label={t(`questionnaire.prayers.${key}`, { defaultValue: key })}
                description={subtitle || undefined}
                icon={
                  iconName ? (
                    <View style={styles.iconCircle}>
                      <MaterialCommunityIcons
                        name={iconName as never}
                        size={22}
                        color={Palette.accent}
                      />
                    </View>
                  ) : undefined
                }
                selected={selected.has(key)}
                onPress={() => onToggle(key)}
                style={styles.row}
                multiSelect
              />
            </View>
          );
        })}
      </View>

      {onNoneToggle && (
        <View style={styles.card}>
          <SelectOption
            label={t('questionnaire.noneOfThem')}
            description={t('questionnaire.noneOfThemHint')}
            selected={!!noneSelected}
            onPress={onNoneToggle}
            style={styles.row}
            multiSelect
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: 26,
    color: Palette.white,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
    overflow: 'hidden',
  },
  row: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  divider: {
    height: 1,
    backgroundColor: Palette.base700,
    marginHorizontal: Spacing.md,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
