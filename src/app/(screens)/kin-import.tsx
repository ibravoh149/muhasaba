import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useImportKinContacts, useKinContacts } from '@/hooks/use-kinship';
import { type ContactListResult, loadPhoneContacts } from '@/lib/device-extras';
import { alertChangeNotSaved } from '@/lib/log-error';
import { ltr } from '@/lib/rtl';

const LIST_MAX = 300;
const NAME_MAX = 80;
const PHONE_SHAPE = /^(?=(?:\D*\d){3})\+?[\d\s().-]{3,31}$/;

const digitsOf = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').replace(/^00/, '');

/** The number as the server takes it, or null when the address book holds something else. */
function cleanPhone(number: string | undefined): string | null {
  const western = (number ?? '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));
  // An extension or a second number after the first is not part of what gets dialled.
  const first = western.split(/[,;]|\s*(?:ext\.?|x)\s*\d/i)[0];
  // Letters, * and # mean a service code or a vanity number, not a plain one.
  if (/[A-Za-z*#]/.test(first)) return null;
  const cleaned = first
    .replace(/[^\d+\s().-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return PHONE_SHAPE.test(cleaned) ? cleaned : null;
}

/** Cut to the server's length without splitting an emoji in two. */
function cutName(name: string): string {
  let out = '';
  for (const char of name) {
    if (out.length + char.length > NAME_MAX) break;
    out += char;
  }
  return out.trim();
}

type Row = { key: string; name: string; phone: string | null; already: boolean };

export default function KinImportScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: mine = [], isPending: loadingMine } = useKinContacts();
  const listFull = !loadingMine && mine.length >= LIST_MAX;
  const importMutation = useImportKinContacts();

  const [loaded, setLoaded] = useState<ContactListResult | null>(null);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const onScreen = useRef(true);

  // With no room left there is nothing to pick, so the address book is not asked for.
  const mayLoad = !loadingMine && !listFull;
  useEffect(() => {
    if (!mayLoad) return;
    let live = true;
    loadPhoneContacts().then((result) => {
      if (live) setLoaded(result);
    });
    return () => {
      live = false;
    };
  }, [mayLoad]);

  useEffect(
    () => () => {
      onScreen.current = false;
    },
    [],
  );

  const rows = useMemo<Row[]>(() => {
    if (loaded?.status !== 'loaded') return [];
    const held = new Set(mine.map((c) => digitsOf(c.phone)).filter((d) => d.length >= 3));
    // Someone saved without a number can only be recognised by name.
    const heldNames = new Set(mine.filter((c) => !c.phone).map((c) => c.name.toLowerCase()));
    return loaded.contacts.map((contact, index) => {
      const phone = contact.phones.map((p) => cleanPhone(p.number)).find(Boolean) ?? null;
      const name = cutName(contact.name);
      return {
        key: String(index),
        name,
        phone,
        already: phone ? held.has(digitsOf(phone)) : heldNames.has(name.toLowerCase()),
      };
    });
  }, [loaded, mine]);

  const needle = query.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => r.name.toLowerCase().includes(needle)) : rows;
  const open = shown.filter((r) => !r.already);
  const allShownChosen = open.length > 0 && open.every((r) => chosen.has(r.key));
  const room = Math.max(0, LIST_MAX - mine.length);
  const over = chosen.size > room;

  function toggle(key: string) {
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setChosen((prev) => {
      const next = new Set(prev);
      for (const row of open) {
        if (allShownChosen) next.delete(row.key);
        else next.add(row.key);
      }
      return next;
    });
  }

  async function add() {
    const people = rows.filter((r) => chosen.has(r.key)).map(({ name, phone }) => ({ name, phone }));
    try {
      const result = await importMutation.mutateAsync(people);
      if (!onScreen.current) return;
      const lines = [t('kinship.importDone', { count: result.created })];
      if (result.skipped > 0) lines.push(t('kinship.importSkipped', { count: result.skipped }));
      if (result.dropped > 0) lines.push(t('kinship.importDropped', { count: result.dropped, max: LIST_MAX }));
      Alert.alert(t('kinship.importTitle'), lines.join('\n'), [{ text: t('common.ok'), onPress: () => router.back() }]);
    } catch (error) {
      if (onScreen.current) alertChangeNotSaved(error);
    }
  }

  let body;
  if (listFull && !loaded) {
    body = (
      <View style={styles.center}>
        <ThemedText style={styles.notice}>{t('kinship.peopleFull', { max: LIST_MAX })}</ThemedText>
      </View>
    );
  } else if (!loaded) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={Palette.white} />
      </View>
    );
  } else if (loaded.status !== 'loaded') {
    const denied = loaded.status === 'denied';
    body = (
      <View style={styles.center}>
        <ThemedText style={styles.notice}>
          {t(denied ? 'kinship.importDenied' : 'kinship.pickerUnavailable')}
        </ThemedText>
        {denied ? (
          <ThemedButton label={t('setup.openSettings')} variant="secondary" onPress={() => void Linking.openSettings()} />
        ) : null}
      </View>
    );
  } else if (rows.length === 0) {
    body = (
      <View style={styles.center}>
        <ThemedText style={styles.notice}>{t('kinship.importEmpty')}</ThemedText>
      </View>
    );
  } else {
    body = (
      <>
        <View style={styles.top}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={Palette.base500} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t('kinship.search')}
              placeholderTextColor={Palette.base500}
              autoCorrect={false}
            />
          </View>
          <View style={styles.countRow}>
            <ThemedText style={[styles.count, over && styles.countOver]}>
              {over ? t(room > 0 ? 'kinship.importRoom' : 'kinship.importFull', { count: room }) : t('kinship.importSelected', { count: chosen.size })}
            </ThemedText>
            {open.length > 0 ? (
              <Pressable onPress={toggleAll} hitSlop={8} accessibilityRole="button">
                <ThemedText style={styles.link}>
                  {t(allShownChosen ? 'kinship.importClear' : 'kinship.importSelectAll')}
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        </View>
        <FlatList
          data={shown}
          keyExtractor={(row) => row.key}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          initialNumToRender={20}
          ListEmptyComponent={<ThemedText style={styles.notice}>{t('kinship.noMatch')}</ThemedText>}
          renderItem={({ item }) => (
            <SelectOption
              multiSelect
              label={item.name}
              description={item.already ? t('kinship.importAlready') : (item.phone ? ltr(item.phone) : t('kinship.importNoNumber'))}
              selected={chosen.has(item.key)}
              disabled={item.already}
              accessibilityState={{ checked: chosen.has(item.key), disabled: item.already }}
              style={item.already && styles.rowOff}
              onPress={() => toggle(item.key)}
            />
          )}
        />
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton
            label={t('kinship.importAdd', { count: chosen.size })}
            onPress={add}
            loading={importMutation.isPending}
            disabled={chosen.size === 0 || over}
            fullWidth
          />
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('kinship.importTitle') }} />
      <View style={styles.root}>{body}</View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  notice: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  top: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, gap: Spacing.sm },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.white, padding: 0 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  countOver: { color: '#E05252' },
  link: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.accent },
  list: { padding: Spacing.lg, gap: Spacing.sm },
  rowOff: { opacity: 0.45 },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
});
