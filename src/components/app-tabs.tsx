import { StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";

import { Tabs } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { Fonts, Palette } from "@/constants/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; labelKey: string; icon: IconName; iconActive: IconName }[] = [
  { name: "index", labelKey: "common.home", icon: "home-outline", iconActive: "home" },
  { name: "goals", labelKey: "common.goals", icon: "checkmark-circle-outline", iconActive: "checkmark-circle" },
  { name: "challenge", labelKey: "common.challenge", icon: "trophy-outline", iconActive: "trophy" },
  { name: "settings", labelKey: "settings.tab", icon: "settings-outline", iconActive: "settings" },
];

export default function AppTabs() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "fade",
        sceneStyle: { backgroundColor: Palette.background },
        tabBarStyle: {
          backgroundColor: Palette.background,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: Palette.primaryShade1,
          elevation: 0,
        },
        tabBarActiveTintColor: Palette.accent,
        tabBarInactiveTintColor: Palette.base500,
        tabBarLabelStyle: {
          fontFamily: Fonts.medium,
          fontSize: 11,
        },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.labelKey),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={24} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
