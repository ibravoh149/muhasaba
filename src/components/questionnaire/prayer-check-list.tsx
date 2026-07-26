import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const FARD_ICONS: Record<string, string> = {
  fajr:    'weather-sunset-up',
  duhr:    'weather-sunny',
  dhuhr:   'weather-sunny',
  asr:     'weather-partly-cloudy',
  maghrib: 'weather-sunset',
  isha:    'weather-night',
};

export function PrayerCheckList({
  sectionTitle,
  sectionSubtitle,
  prayers,
  selected,
  onToggle,
}: Readonly<{
  sectionTitle: string;
  sectionSubtitle: string;
  prayers: readonly string[];
  selected: Set<string>;
  onToggle: (key: string) => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionTitle}>{sectionTitle}</ThemedText>
        <ThemedText style={styles.sectionSubtitle}>{sectionSubtitle}</ThemedText>
      </View>

      <View style={styles.list}>
        {prayers.map(key => {
          const iconName = FARD_ICONS[key];
          const isSelected = selected.has(key);

          return (
            <SelectOption
              key={key}
              label={t(`questionnaire.prayers.${key}`, { defaultValue: key })}
              description={iconName ? t(`questionnaire.prayerSubtitles.${key}`) : undefined}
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
              selected={isSelected}
              onPress={() => onToggle(key)}
              style={isSelected ? styles.rowSelected : styles.row}
              multiSelect
            />
          );
        })}
      </View>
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
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  list: {
    gap: Spacing.xs,
  },
  row: {
    borderColor: Palette.base700,
  },
  rowSelected: {
    borderColor: Palette.accent,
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
