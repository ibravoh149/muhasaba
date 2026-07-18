import { Pressable } from "react-native";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { Palette, Spacing } from "@/constants/theme";

export function BackButton() {
  const router = useRouter();
  return (
    <Pressable onPress={() => router.back()} hitSlop={8} style={{ marginRight: Spacing.sm }}>
      <Ionicons name="chevron-back" size={24} color={Palette.white} />
    </Pressable>
  );
}
