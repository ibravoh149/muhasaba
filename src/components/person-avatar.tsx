import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Image } from 'expo-image';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, Palette } from '@/constants/theme';

function initials(name: string) {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || '?'
  );
}

// A person's photo, or their initials when they have none or it fails to load.
export function PersonAvatar({
  uri,
  name,
  size = 40,
}: Readonly<{ uri?: string | null; name: string; size?: number }>) {
  const box = { width: size, height: size };
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (uri && uri !== failedUri) {
    return (
      <Image source={{ uri }} style={[styles.avatar, box]} contentFit="cover" onError={() => setFailedUri(uri)} />
    );
  }
  return (
    <View style={[styles.avatar, styles.fallback, box]}>
      <ThemedText style={[styles.initials, { fontSize: size * 0.35, lineHeight: size * 0.45 }]}>
        {initials(name)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderRadius: BorderRadius.full,
  },
  fallback: {
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: Fonts.semiBold,
    color: Palette.primaryShade3,
  },
});
