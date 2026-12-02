import React from "react";
import { Stack } from "expo-router";
import { RoleGuard } from "../../src/auth/RoleGuard";
export default function AuthLayout() {
  return (
    <RoleGuard>
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
