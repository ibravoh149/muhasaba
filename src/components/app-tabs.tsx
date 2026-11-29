import { Platform } from "react-native";
import { useTranslation } from "react-i18next";

import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";

import { Ionicons } from "@expo/vector-icons";

import { Fonts, FontSizes, Palette } from "@/constants/theme";

export default function AppTabs() {
  const { t } = useTranslation();

  if (Platform.OS === "android") {
    return (
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: Palette.background,
            borderTopWidth: 0,
            elevation: 0,
          },
          tabBarActiveTintColor: Palette.accent,
          tabBarInactiveTintColor: Palette.base500,
          tabBarLabelStyle: {
            fontFamily: Fonts.regular,
            fontSize: FontSizes.xs,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t("common.home"),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? "home" : "home-outline"}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="goals"
          options={{
            title: t("common.goals"),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? "list" : "list-outline"}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="challenge"
          options={{
            title: t("common.challenge"),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? "trophy" : "trophy-outline"}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t("settings.tab"),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? "settings" : "settings-outline"}
                size={22}
                color={color as string}
              />
            ),
          }}
        />
      </Tabs>
    );
  }

  return (
    <NativeTabs
      backgroundColor={Palette.background}
      blurEffect="none"
      shadowColor="transparent"
      minimizeBehavior="never"
      disableTransparentOnScrollEdge
      unstable_nativeProps={{
        nativeContainerStyle: { backgroundColor: Palette.background },
      }}
      iconColor={{ default: Palette.base500, selected: Palette.accent }}
      labelStyle={{
        default: {
          color: Palette.base500,
          fontFamily: Fonts.regular,
          fontSize: FontSizes.xs,
        },
        selected: {
          color: Palette.accent,
          fontFamily: Fonts.medium,
          fontSize: FontSizes.xs,
        },
      }}
    >
      <NativeTabs.Trigger name="index" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>{t("common.home")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/home.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="goals" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>
          {t("common.goals")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/menu.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="challenge" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>
          {t("common.challenge")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/challenge.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>
          {t("settings.tab")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/settings.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
