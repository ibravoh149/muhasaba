import { Pressable } from "react-native";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { Palette, Spacing } from "@/constants/theme";
import { flipInRtl } from "@/lib/rtl";

export function BackButton() {
  const router = useRouter();
  return (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/'))} hitSlop={8} style={{ marginEnd: Spacing.sm }}>
      <Ionicons name="chevron-back" size={24} color={Palette.white} style={flipInRtl} />
    </Pressable>
  );
}

// The navigator calls header options as plain functions inside its own header, so a
// component with hooks must be rendered as an element, not handed over directly.
export const renderBackButton = () => <BackButton />;
