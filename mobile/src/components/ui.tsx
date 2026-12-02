import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { TextInputProps } from "react-native";
export const colors = {
  ink: "#14283B",
  muted: "#627381",
  primary: "#1965D6",
  surface: "#FFFFFF",
  background: "#F4F6FA",
  border: "#DAE1EA",
  danger: "#B62C35",
};
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 20, gap: 16 },
  content: {
    flexGrow: 1,
    backgroundColor: colors.background,
    padding: 20,
    gap: 16,
  },
  title: { fontSize: 27, fontWeight: "700", color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 22, color: colors.muted },
  card: {
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.surface,
    gap: 10,
  },
  label: { fontSize: 14, fontWeight: "600", color: colors.ink },
  error: { color: colors.danger, lineHeight: 21 },
});
export function Button({
  title,
  onPress,
  disabled,
  quiet = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        padding: 14,
        borderRadius: 10,
        alignItems: "center",
        backgroundColor: quiet ? "#E7EFFA" : colors.primary,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text
        style={{
          color: quiet ? colors.primary : "white",
          fontWeight: "600",
          fontSize: 16,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 10,
          padding: 13,
          backgroundColor: "white",
          color: colors.ink,
        }}
        {...props}
      />
    </View>
  );
}
export function Feedback({
  loading,
  message,
  action,
  secondary,
}: {
  loading?: boolean;
  message?: string;
  action?: () => void;
  secondary?: () => void;
}) {
  return (
    <View style={{ padding: 24, gap: 14 }}>
      {loading ? (
        <>
          <ActivityIndicator accessibilityLabel="Loading" />
          <Text>Loading...</Text>
        </>
      ) : (
        <Text accessibilityRole="alert" style={styles.subtitle}>
          {message}
        </Text>
      )}
      {action && <Button title="Retry" onPress={action} quiet />}
      {secondary && (
        <Button title="Use another account" onPress={secondary} quiet />
      )}
    </View>
  );
}
