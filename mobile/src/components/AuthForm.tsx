import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text } from "react-native";
import { Link } from "expo-router";
import { useSession } from "../auth/SessionProvider";
import { Button, Field, styles } from "./ui";
export function AuthForm({ signup = false }: { signup?: boolean }) {
  const { authenticate } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
            : "Sign in to manage your deliveries."}
        </Text>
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
        <Link
          href={signup ? "/(auth)/login" : "/(auth)/signup"}
          style={{ padding: 14, textAlign: "center" }}
        >
          {signup
            ? "Already registered? Sign in"
            : "New here? Create an account"}
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
