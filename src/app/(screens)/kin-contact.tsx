import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getLocales } from 'expo-localization';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { DialCodeSheet } from '@/components/dial-code-sheet';
import { KinGroupSheet } from '@/components/kinship/group-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import {
  type KinContact,
  useKinContacts,
  useKinGroups,
  useRemoveKinContact,
  useSaveKinContact,
} from '@/hooks/use-kinship';
import { pickContact } from '@/lib/device-extras';
import { countryName, countryOfPhone, dialCodeOf, flagOf, withDialCode } from '@/lib/dial';
import { alertChangeNotSaved } from '@/lib/log-error';

const IOS_HEADER = 44;
const deviceRegion = getLocales()[0]?.regionCode ?? null;
const NAME_MAX = 80;
const PHONE_MAX = 32;
const NOTE_MAX = 500;
const PHONE_SHAPE = /^(?=(?:\D*\d){3})\+?[\d\s().-]{3,31}$/;

export default function KinContactScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: contacts = [] } = useKinContacts();
  const { data: groups = [] } = useKinGroups();
  const saveMutation = useSaveKinContact();
  const removeMutation = useRemoveKinContact();

  const scroll = useRef<ScrollViewInstance>(null);

  const existing = id ? contacts.find((c) => c.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [groupId, setGroupId] = useState<string | null>(existing?.group_id ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [picking, setPicking] = useState(false);
  const [pickedIso, setPickedIso] = useState<string | null>(null);
  const [codeSheet, setCodeSheet] = useState(false);
  const [groupSheet, setGroupSheet] = useState(false);
  const groupLabel = groups.find((g) => g.id === groupId)?.name ?? t('kinship.noGroup');

  const country = countryOfPhone(phone, pickedIso);
  // A country code with no number after it is no phone number yet.
  const phoneText = phone.replace(/\D/g, '') === dialCodeOf(phone) ? '' : phone.trim();

  const phoneOk = phoneText === '' || PHONE_SHAPE.test(phoneText);
  const canSave = name.trim().length > 0 && phoneOk;

  function fill(pickedName: string, pickedPhone: string | undefined) {
    if (pickedName) setName(pickedName.slice(0, NAME_MAX));
    setPhone((pickedPhone ?? '').slice(0, PHONE_MAX));
  }

  async function pick() {
    setPicking(true);
    const result = await pickContact();
    setPicking(false);
    if (result.status === 'cancelled') return;
    if (result.status === 'unavailable') {
      Alert.alert(t('kinship.pickerUnavailable'));
      return;
    }
    if (result.status !== 'picked') {
      const limited = result.status === 'limited';
      Alert.alert(
        t(limited ? 'kinship.contactsLimitedTitle' : 'kinship.contactsDeniedTitle'),
        t(limited ? 'kinship.contactsLimitedBody' : 'kinship.contactsDeniedBody'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('setup.openSettings'), onPress: () => void Linking.openSettings() },
        ],
      );
      return;
    }
    const { name: pickedName, phones } = result.contact;
    if (phones.length <= 1) {
      fill(pickedName, phones[0]?.number);
      return;
    }
    Alert.alert(pickedName || t('kinship.phone'), t('kinship.whichNumber'), [
      ...phones.slice(0, 4).map(({ number, label }) => ({
        text: label ? `${label}: ${number}` : number,
        onPress: () => fill(pickedName, number),
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }

  function save() {
    saveMutation.mutate(
      {
        id: existing?.id,
        name: name.trim(),
        phone: phoneText || null,
        group_id: groupId,
        note: note.trim() || null,
      },
      {
        onSuccess: ({ data }) => {
          // Adding a number that someone in the list already has gives that person back.
          const holder = existing ? undefined : (data as { contact?: KinContact }).contact;
          if (!holder || holder.name === name.trim()) {
            router.back();
            return;
          }
          Alert.alert(t('kinship.numberTakenTitle'), t('kinship.numberTaken', { name: holder.name }), [
            { text: t('common.ok'), style: 'cancel' },
            {
              text: t('kinship.editPerson'),
              onPress: () => router.replace({ pathname: '/(screens)/kin-contact', params: { id: holder.id } }),
            },
          ]);
        },
        onError: alertChangeNotSaved,
      },
    );
  }

  function askRemove() {
    if (!existing) return;
    Alert.alert(t('kinship.removePersonAsk', { name: existing.name }), t('kinship.removePersonHint'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('kinship.remove'),
        style: 'destructive',
        onPress: () => removeMutation.mutate(existing.id, { onSuccess: () => router.back(), onError: alertChangeNotSaved }),
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: t(existing ? 'kinship.editPerson' : 'kinship.addPerson') }} />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + IOS_HEADER}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {existing ? null : (
            <ThemedButton label={t('kinship.pickFromContacts')} variant="secondary"
              onPress={() => void pick()}
              loading={picking}
            />
          )}
          <ThemedInput
            label={t('kinship.name')}
            accessibilityLabel={t('kinship.name')}
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX}
            autoCapitalize="words"
          />
          <ThemedText style={styles.label}>{t('kinship.phone')}</ThemedText>
          <View style={styles.phoneRow}>
            <Pressable
              style={styles.code}
              onPress={() => setCodeSheet(true)}
              accessibilityRole="button"
              accessibilityLabel={
                country
                  ? `${t('kinship.countryCode')}: ${countryName(country, i18n.language)} +${country[1]}`
                  : t('kinship.countryCode')
              }
            >
              <ThemedText style={styles.codeText}>
                {country ? `${flagOf(country[0])} +${country[1]}` : t('kinship.codeButton')}
              </ThemedText>
              <Ionicons name="chevron-down" size={14} color={Palette.base400} />
            </Pressable>
            <ThemedInput
              containerStyle={styles.phoneInput}
              accessibilityLabel={t('kinship.phone')}
              placeholder={t('kinship.phonePlaceholder')}
              value={phone}
              onChangeText={setPhone}
              maxLength={PHONE_MAX}
              keyboardType="phone-pad"
              error={phoneOk ? undefined : t('kinship.phoneInvalid')}
            />
          </View>
          <ThemedText style={styles.hint}>{t('kinship.phoneHint')}</ThemedText>

          <ThemedText style={styles.label}>{t('kinship.group')}</ThemedText>
          <Pressable
            style={styles.groupRow}
            onPress={() => setGroupSheet(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t('kinship.group')}: ${groupLabel}`}
          >
            <ThemedText style={styles.groupText} numberOfLines={1}>
              {groupLabel}
            </ThemedText>
            <Ionicons name="chevron-down" size={16} color={Palette.base400} />
          </Pressable>
          <ThemedButton
            label={t('kinship.manageGroups')}
            variant="ghost"
            onPress={() => router.push('/(screens)/kin-groups')}
          />

          <ThemedInput
            label={t('kinship.note')}
            accessibilityLabel={t('kinship.note')}
            placeholder={t('kinship.notePlaceholder')}
            value={note}
            onChangeText={setNote}
            maxLength={NOTE_MAX}
            multiline
            onFocus={() => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 350)}
            style={styles.long}
          />
          {existing ? (
            <ThemedButton
              label={t('kinship.removePerson')}
              variant="ghost"
              onPress={askRemove}
              loading={removeMutation.isPending}
            />
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton
            label={t('adhkar.own.save')}
            onPress={save}
            disabled={!canSave}
            loading={saveMutation.isPending}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
      <KinGroupSheet
        visible={groupSheet}
        groups={groups}
        selectedId={groupId}
        onPick={setGroupId}
        onClose={() => setGroupSheet(false)}
      />
      <DialCodeSheet
        visible={codeSheet}
        selectedIso={country?.[0]}
        firstIso={deviceRegion}
        onPick={(picked) => {
          setPickedIso(picked[0]);
          setPhone(withDialCode(phone, picked[1]).slice(0, PHONE_MAX));
        }}
        onClose={() => setCodeSheet(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
  phoneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginTop: -Spacing.sm },
  phoneInput: { flex: 1 },
  code: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 52,
    minWidth: 112,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
  },
  codeText: { fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white },
  label: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400, marginTop: -Spacing.sm },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    height: 52,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
    marginTop: -Spacing.sm,
  },
  groupText: { flex: 1, fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white },
  long: { minHeight: 80, textAlignVertical: 'top' },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
});
