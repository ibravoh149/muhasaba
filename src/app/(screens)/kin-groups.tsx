import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { type KinGroup, useKinContacts, useKinGroups, useRemoveKinGroup, useSaveKinGroup } from '@/hooks/use-kinship';
import { KIN_GROUPS_MAX, KIN_RHYTHMS, rhythmText } from '@/lib/kinship';
import { alertChangeNotSaved } from '@/lib/log-error';

const IOS_HEADER = 44;
const NAME_MAX = 40;

type Draft = { id?: string; name: string; every_days: number | null };

export default function KinGroupsScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data: groups = [] } = useKinGroups();
  const { data: contacts = [] } = useKinContacts();
  const full = groups.length >= KIN_GROUPS_MAX;
  const members = new Map<string, number>();
  for (const person of contacts) {
    if (person.group_id) members.set(person.group_id, (members.get(person.group_id) ?? 0) + 1);
  }
  const saveMutation = useSaveKinGroup();
  const removeMutation = useRemoveKinGroup();
  const [draft, setDraft] = useState<Draft | null>(null);

  function save() {
    if (!draft) return;
    saveMutation.mutate(
      { id: draft.id, name: draft.name.trim(), every_days: draft.every_days },
      { onSuccess: () => setDraft(null), onError: alertChangeNotSaved },
    );
  }

  function askRemove(group: KinGroup) {
    Alert.alert(t('kinship.removeGroupAsk', { name: group.name }), t('kinship.removeGroupHint'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('kinship.remove'),
        style: 'destructive',
        onPress: () =>
          removeMutation.mutate(group.id, { onSuccess: () => setDraft(null), onError: alertChangeNotSaved }),
      },
    ]);
  }

  const rhythms = [...KIN_RHYTHMS];
  if (draft && !rhythms.includes(draft.every_days)) rhythms.push(draft.every_days);

  return (
    <>
      <Stack.Screen options={{ title: draft ? t(draft.id ? 'kinship.editGroup' : 'kinship.addGroup') : t('kinship.groupsTitle') }} />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + IOS_HEADER}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {draft ? (
            <>
              <ThemedInput
                label={t('kinship.groupName')}
                accessibilityLabel={t('kinship.groupName')}
                placeholder={t('kinship.groupNamePlaceholder')}
                value={draft.name}
                onChangeText={(name) => setDraft({ ...draft, name })}
                maxLength={NAME_MAX}
                autoFocus={!draft.id}
              />
              <ThemedText style={styles.label}>{t('kinship.rhythmQuestion')}</ThemedText>
              <ThemedText style={styles.hint}>{t('kinship.rhythmHint')}</ThemedText>
              <View style={styles.list}>
                {rhythms.map((days) => (
                  <SelectOption
                    key={String(days)}
                    label={rhythmText(days, t)}
                    selected={draft.every_days === days}
                    onPress={() => setDraft({ ...draft, every_days: days })}
                  />
                ))}
              </View>
              {draft.id ? (
                <ThemedButton
                  label={t('kinship.removeGroup')}
                  variant="ghost"
                  onPress={() => askRemove(draft as KinGroup)}
                  loading={removeMutation.isPending}
                />
              ) : null}
            </>
          ) : (
            <>
              <ThemedText style={styles.hint}>{t('kinship.groupsHint')}</ThemedText>
              {groups.map((group) => (
                <Pressable
                  key={group.id}
                  style={styles.row}
                  onPress={() => setDraft({ ...group })}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('kinship.editGroup')}: ${group.name}`}
                >
                  <View style={styles.rowText}>
                    <ThemedText style={styles.name}>{group.name}</ThemedText>
                    <ThemedText style={styles.hint}>
                      {`${t('kinship.people', { count: members.get(group.id) ?? 0 })} · ${rhythmText(group.every_days, t)}`}
                    </ThemedText>
                  </View>
                  <Ionicons name="create-outline" size={18} color={Palette.base400} />
                </Pressable>
              ))}
            </>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          {draft ? (
            <>
              <ThemedButton
                label={t('adhkar.own.save')}
                onPress={save}
                disabled={draft.name.trim().length === 0}
                loading={saveMutation.isPending}
                fullWidth
              />
              <ThemedButton label={t('common.cancel')} variant="ghost" onPress={() => setDraft(null)} fullWidth />
            </>
          ) : (
            <>
              {full ? <ThemedText style={styles.full}>{t('kinship.groupsFull', { max: KIN_GROUPS_MAX })}</ThemedText> : null}
              <ThemedButton
                label={t('kinship.addGroup')}
                onPress={() => setDraft({ name: '', every_days: null })}
                disabled={full}
                fullWidth
              />
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
  label: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  full: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  list: { gap: 2 },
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
  name: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, gap: Spacing.xs },
});
