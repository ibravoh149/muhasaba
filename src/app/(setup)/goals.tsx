import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { AuthBackground } from "@/components/auth-background";
import { BrandLogo } from "@/components/brand-logo";
import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { SelectOption } from "@/components/select-option";
import { SetupProgress } from "@/components/setup-progress";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useDeedCategories } from "@/hooks/use-deed-categories";
import { useAddDeedCategories } from "@/hooks/use-deed-configs";
import { alertChangeNotSaved } from "@/lib/log-error";
import type { DeedCategory } from "@/types/deed";

function CategoryRow({
  category,
  isSelected,
  onToggle,
}: Readonly<{
  category: DeedCategory;
  isSelected: boolean;
  onToggle: () => void;
}>) {
  const { t } = useTranslation();
  const goalImage = CATEGORY_IMAGES[category.key];
  return (
    <SelectOption
      label={t(`goals.${category.key}`)}
      description={category.description}
      selected={isSelected}
      multiSelect
      onPress={onToggle}
      icon={goalImage ? <Image source={goalImage} style={styles.categoryIcon} /> : null}
    />
  );
}

export default function SetupGoalsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: categories, isLoading, isError, refetch } = useDeedCategories();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { mutate: addCategories, isPending } = useAddDeedCategories();

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function renderList() {
    if (isLoading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator color={Palette.accent} />
        </View>
      );
    }

    if (isError || !categories) {
      return (
        <View style={styles.centered}>
          <ThemedText style={styles.errorText}>{t("common.error")}</ThemedText>
          <TouchableOpacity onPress={() => refetch()}>
            <ThemedText style={styles.retryText}>
              {t("common.retry")}
            </ThemedText>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {categories.map((category) => (
          <CategoryRow
            key={category.id}
            category={category}
            isSelected={selected.has(category.id)}
            onToggle={() => toggle(category.id)}
          />
        ))}
      </ScrollView>
    );
  }

  return (
    <AuthBackground variant="right">
      <View style={styles.container}>
        <BrandLogo />
        <ThemedText style={styles.logo}>{t("common.appName")}</ThemedText>
        <SetupProgress step={3} total={4} />
        <View style={styles.heading}>
          <ThemedText type="subtitle" style={styles.title}>
            {t("setup.selectGoals")}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {t("setup.selectGoalsSubtitle")}
          </ThemedText>
        </View>

        {renderList()}

        <ThemedButton
          label={t("setup.continue")}
          onPress={() =>
            addCategories(Array.from(selected), {
              onSuccess: () => router.push("/(setup)/notifications"),
              onError: alertChangeNotSaved,
            })
          }
          loading={isPending}
          disabled={selected.size === 0 || isPending}
        />
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.xxl,
    gap: Spacing.lg,
  },
  heading: {
    gap: Spacing.sm,
  },
  logo: {
    fontFamily: Fonts.display,
    fontSize: FontSizes.sm,
    lineHeight: FontSizes.xxl * 1.4,
    textTransform: "uppercase",
  },
  title: {
    fontSize: FontSizes.xl,
    textAlign: "center",
  },
  subtitle: {
    color: Palette.base400,
    fontSize: FontSizes.md,
    lineHeight: LineHeights.sm * 1.6,
    textAlign: "center",
  },
  list: {
    flex: 1,
  },
  listContent: {
    gap: Spacing.sm,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.sm,
  },
  errorText: {
    color: Palette.base400,
    fontSize: FontSizes.md,
  },
  retryText: {
    color: Palette.accent,
    fontSize: FontSizes.md,
  },
  categoryIcon: {
    width: 72,
    height: 72,
  },
});
