import { useTranslation } from "react-i18next";

import { NativeTabs } from "expo-router/unstable-native-tabs";

import { Fonts, FontSizes, Palette } from "@/constants/theme";

export default function AppTabs() {
  const { t } = useTranslation();

  return (
    <NativeTabs
      backgroundColor={Palette.background}
      blurEffect="none"
      shadowColor="transparent"
      minimizeBehavior="never"
      disableTransparentOnScrollEdge
      unstable_nativeProps={{ nativeContainerStyle: { backgroundColor: Palette.background } }}
      iconColor={{ default: Palette.base500, selected: Palette.accent }}
      labelStyle={{
        default: { color: Palette.base500, fontFamily: Fonts.regular, fontSize: FontSizes.xs },
        selected: { color: Palette.accent, fontFamily: Fonts.medium, fontSize: FontSizes.xs },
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
        <NativeTabs.Trigger.Label>{t("common.goals")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/menu.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="challenge" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>{t("common.challenge")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/challenge.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings" disableTransparentOnScrollEdge>
        <NativeTabs.Trigger.Label>{t("settings.tab")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require("@/assets/images/tabIcons/settings.png")}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
