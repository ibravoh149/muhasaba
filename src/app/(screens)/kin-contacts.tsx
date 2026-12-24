import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PressableScale, SkeletonList } from '@/components/motion';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { type KinContact, useKinContacts, useKinGroups } from '@/hooks/use-kinship';
import { usePullRefresh } from '@/hooks/use-pull-refresh';
import { useToday } from '@/hooks/use-today';
import { initialOf, lastReachedText, rhythmText } from '@/lib/kinship';
import { flipInRtl } from '@/lib/rtl';

export default function KinContactsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const { data: contacts = [], isPending, refetch } = useKinContacts();
  const { data: groups = [], refetch: refetchGroups } = useKinGroups();
  const pull = usePullRefresh(() => Promise.all([refetch(), refetchGroups()]));

  const sections = [
    ...groups.map((group) => ({
      key: group.id,
      title: group.name,
      hint: group.every_days ? rhythmText(group.every_days, t) : null,
      people: contacts.filter((c) => c.group_id === group.id),
    })),
    {
      key: 'none',
      title: groups.length > 0 ? t('kinship.noGroup') : t('kinship.everyone'),
      hint: null,
      people: contacts.filter((c) => !c.group_id || !groups.some((g) => g.id === c.group_id)),
    },
  ].filter((section) => section.people.length > 0);

  const edit = (person?: KinContact) =>
    router.push({ pathname: '/(screens)/kin-contact', params: person ? { id: person.id } : {} });

  return (
    <>
      <Stack.Screen options={{ title: t('kinship.peopleTitle') }} />
      <View style={styles.root}>
        {isPending ? (
          <SkeletonList rowHeight={72} />
        ) : (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl {...pull} tintColor={Palette.white} />}
          >
            <PressableScale
              scaleTo={0.985}
              style={styles.groupsRow}
              onPress={() => router.push('/(screens)/kin-groups')}
              accessibilityRole="button"
            >
              <Ionicons name="people-outline" size={20} color={Palette.accent} />
              <View style={styles.rowText}>
                <ThemedText style={styles.name}>{t('kinship.groupsTitle')}</ThemedText>
                <ThemedText style={styles.hint}>
                  {groups.length > 0 ? groups.map((g) => g.name).join(', ') : t('kinship.groupsHint')}
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Palette.base400} style={flipInRtl} />
            </PressableScale>

            <PressableScale
              scaleTo={0.985}
              style={styles.groupsRow}
              onPress={() => router.push('/(screens)/kin-import')}
              accessibilityRole="button"
            >
              <Ionicons name="person-add-outline" size={20} color={Palette.accent} />
              <View style={styles.rowText}>
                <ThemedText style={styles.name}>{t('kinship.importTitle')}</ThemedText>
                <ThemedText style={styles.hint}>{t('kinship.importHint')}</ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Palette.base400} style={flipInRtl} />
            </PressableScale>

            {contacts.length === 0 ? (
              <View style={styles.empty}>
                <ThemedText style={styles.emptyTitle}>{t('kinship.empty')}</ThemedText>
                <ThemedText style={styles.emptyText}>{t('kinship.emptyHint')}</ThemedText>
              </View>
            ) : null}

            {sections.map((section) => (
              <View key={section.key} style={styles.section}>
                <ThemedText style={styles.sectionTitle}>
                  {section.hint ? `${section.title} · ${section.hint}` : section.title}
                </ThemedText>
                {section.people.map((person) => (
                  <Pressable
                    key={person.id}
                    style={styles.row}
                    onPress={() => edit(person)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('kinship.editPerson')}: ${person.name}`}
                  >
                    <View style={styles.avatar}>
                      <ThemedText style={styles.avatarText}>{initialOf(person.name)}</ThemedText>
                    </View>
                    <View style={styles.rowText}>
                      <ThemedText style={styles.name} numberOfLines={1}>
                        {person.name}
                      </ThemedText>
                      <ThemedText style={styles.hint} numberOfLines={1}>
                        {person.phone
                          ? `${person.phone} · ${lastReachedText(person.last_reached_on, today, t)}`
                          : lastReachedText(person.last_reached_on, today, t)}
                      </ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Palette.base400} style={flipInRtl} />
                  </Pressable>
                ))}
              </View>
            ))}
          </ScrollView>
        )}
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton label={t('kinship.addPerson')} onPress={() => edit()} fullWidth />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
  groupsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  section: { gap: Spacing.sm },
  sectionTitle: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
    padding: Spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.accent },
  name: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl * 2 },
  emptyTitle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white, textAlign: 'center' },
  emptyText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
});
