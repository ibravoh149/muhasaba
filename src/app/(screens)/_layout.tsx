import { Stack } from 'expo-router';

import { BackButton } from '@/components/back-button';
import { Fonts, FontSizes, Palette } from '@/constants/theme';

export default function ScreensLayout() {
  return (
    <Stack
      initialRouteName="index"
      screenOptions={{
        headerStyle: { backgroundColor: Palette.background },
        headerTintColor: Palette.white,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md },
        contentStyle: { backgroundColor: Palette.background },
        headerLeft: BackButton,
      }}
    />
  );
}
