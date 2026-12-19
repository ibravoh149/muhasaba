import { Stack } from 'expo-router';

import { renderBackButton } from '@/components/back-button';
import { STACK_ANIMATION } from '@/constants/motion';
import { Fonts, FontSizes, Palette } from '@/constants/theme';

export default function QuestionnaireLayout() {
  return (
    <Stack
      screenOptions={{
        animation: STACK_ANIMATION,
        headerStyle: { backgroundColor: Palette.background },
        headerTintColor: Palette.white,
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        headerTitleStyle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md },
        contentStyle: { backgroundColor: Palette.background },
        headerLeft: renderBackButton,
      }}
    />
  );
}
