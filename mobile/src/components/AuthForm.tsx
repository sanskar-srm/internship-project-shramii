import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
  Pressable,
} from "react-native";
import { Link } from "expo-router";
import { useSession } from "../auth/SessionProvider";
import { Button, Field, styles, colors } from "./ui";
import type { Role } from "../types";
export function AuthForm({ signup = false }: { signup?: boolean }) {
  const { authenticate } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<Role>("CUSTOMER");
  async function submit() {
    if (
      (signup && name.trim().length < 2) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      password.trim().length < 8
    ) {
      setError(
        "Enter a valid email and a password of at least 8 characters. Signup also needs your name.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authenticate(signup ? "signup" : "login", {
        name: name.trim(),
        email: email.trim(),
        password,
        ...(!signup ? { role } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { flexGrow: 1, justifyContent: "center" },
        ]}
      >
        <Text style={styles.subtitle}>SHRAMII / DELIVERY</Text>
        <Text style={styles.title}>
          {signup ? "Create your account" : "Welcome back"}
        </Text>
        <Text style={styles.subtitle}>
          {signup
            ? "Place an order and follow your delivery."
            : role === "CUSTOMER"
              ? "Place orders and track your deliveries."
              : role === "ADMIN"
                ? "Manage orders and assign delivery agents."
                : "View assignments and share your delivery location."}
        </Text>
        {!signup && (
          <View
            accessibilityRole="tablist"
            style={{
              flexDirection: "row",
              backgroundColor: "#E7EFFA",
              borderRadius: 12,
              padding: 4,
              gap: 4,
            }}
          >
            {(
              [
                ["CUSTOMER", "Customer"],
                ["ADMIN", "Admin"],
                ["AGENT", "Agent"],
              ] as const
            ).map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityState={{
                  selected: role === value,
                  disabled: busy,
                }}
                disabled={busy}
                onPress={() => {
                  setRole(value);
                  setError("");
                }}
                style={{
                  flex: 1,
                  paddingVertical: 13,
                  alignItems: "center",
                  borderRadius: 9,
                  backgroundColor: role === value ? "white" : "transparent",
                }}
              >
                <Text
                  style={{
                    fontWeight: "600",
                    color: role === value ? colors.primary : colors.muted,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        {signup && (
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            maxLength={80}
          />
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          maxLength={254}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={signup ? "new-password" : "current-password"}
          maxLength={128}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <Button
          title={
            busy ? "Please wait..." : signup ? "Create account" : "Sign in"
          }
          disabled={busy}
          onPress={() => {
            void submit();
          }}
        />
        {(signup || role === "CUSTOMER") && (
          <Link
            href={signup ? "/(auth)/login" : "/(auth)/signup"}
            style={{ padding: 14, textAlign: "center" }}
          >
            {signup
              ? "Already registered? Sign in"
              : "New here? Create an account"}
          </Link>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
