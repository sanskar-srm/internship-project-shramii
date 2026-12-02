import React from "react";
import { Stack } from "expo-router";
import { StripeProvider } from "@stripe/stripe-react-native";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "../src/auth/SessionProvider";
import { StripeCallback } from "../src/components/StripeCallback";
export default function RootLayout() {
  const navigation = (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </SessionProvider>
  );
  const key = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  return key?.startsWith("pk_test_") ? (
    <StripeProvider publishableKey={key} urlScheme="shramii">
      <StripeCallback />
      {navigation}
    </StripeProvider>
  ) : (
    navigation
  );
}
