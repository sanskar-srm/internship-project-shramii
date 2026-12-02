import React from "react";
import { Redirect } from "expo-router";
import { RoleGuard } from "../src/auth/RoleGuard";
export default function Index() {
  return (
    <RoleGuard>
      <Redirect href="/(auth)/login" />
    </RoleGuard>
  );
}
