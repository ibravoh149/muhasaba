import { Pressable } from 'react-native';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

function HeaderBack() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()} hitSlop={8} style={{ marginRight: Spacing.sm }}>
      <Ionicons name="chevron-back" size={24} color={Palette.white} />
    </Pressable>
  );
}

export default function ScreensLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Palette.background },
        headerTintColor: Palette.white,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md },
        contentStyle: { backgroundColor: Palette.background },
        headerLeft: HeaderBack,
      }}
    />
  );
}
