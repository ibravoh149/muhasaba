import { Platform, StyleSheet, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";

import { BottomSheet } from "@/components/bottom-sheet";
import { ThemedButton } from "@/components/themed-button";
import { Spacing } from "@/constants/theme";

export function TimePickerSheet({
  visible,
  onClose,
  value,
  onChange,
  maximumDate,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  value: Date;
  onChange: (date: Date) => void;
  maximumDate?: Date;
}>) {
  if (Platform.OS === "android") {
    if (!visible) return null;
    return (
      <DateTimePicker
        mode="time"
        value={value}
        display="default"
        maximumDate={maximumDate}
        onValueChange={(_, date) => {
          onClose();
          onChange(date);
        }}
        onDismiss={onClose}
      />
    );
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.content}>
        <DateTimePicker
          mode="time"
          value={value}
          display="spinner"
          maximumDate={maximumDate}
          onValueChange={(_, date) => {
            onChange(date);
          }}
          style={styles.picker}
        />
        <ThemedButton label="Done" onPress={onClose} fullWidth />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
  },
  picker: {
    height: 200,
  },
});
