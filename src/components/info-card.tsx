import { StyleSheet, View } from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { ThemedText } from "@/components/themed-text";
import { BorderRadius, Fonts, FontSizes, Spacing } from "@/constants/theme";

type IoniconsName = React.ComponentProps<typeof Ionicons>["name"];
type InfoCardType = "warning" | "info" | "success" | "error";

const TYPE_COLORS: Record<
  InfoCardType,
  { bg: string; border: string; circleBg: string; accent: string }
> = {
  warning: {
    bg: "#1C1208",
    border: "#3D2010",
    circleBg: "#2A1208",
    accent: "#DC8233",
  },
  info: {
    bg: "#081824",
    border: "#103045",
    circleBg: "#0A1E2E",
    accent: "#4A9ECA",
  },
  success: {
    bg: "#0A1A0A",
    border: "#1A3D1A",
    circleBg: "#0A1E0A",
    accent: "#4CAF50",
  },
  error: {
    bg: "#1A0808",
    border: "#3D1010",
    circleBg: "#2A0A0A",
    accent: "#EF5350",
  },
};

export function InfoCard({
  icon,
  title,
  description,
  type = "info",
}: Readonly<{
  icon: IoniconsName;
  title: string;
  description: string;
  type?: InfoCardType;
}>) {
  const colors = TYPE_COLORS[type];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.circleBg, borderColor: colors.accent },
        ]}
      >
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <View style={styles.content}>
        <ThemedText style={[styles.title, { color: colors.accent }]}>
          {title}
        </ThemedText>
        <ThemedText style={styles.description}>{description}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: "#D1D5DC",
    lineHeight: 18,
  },
});
