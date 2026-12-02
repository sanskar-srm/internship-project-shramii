import React from "react";
import { Stack } from "expo-router";
import { RoleGuard } from "../../src/auth/RoleGuard";
export default function AdminLayout() {
  return (
    <RoleGuard role="ADMIN">
      <Stack>
        <Stack.Screen
          name="orders"
          options={{ title: "Admin / assignments" }}
        />
      </Stack>
    </RoleGuard>
  );
}
