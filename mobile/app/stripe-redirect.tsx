import React from "react";
import { Redirect } from "expo-router";
import { RoleGuard } from "../src/auth/RoleGuard";
// The root StripeCallback handles the payment URL. Re-entry returns to the role
// home; opening the order's Check payment result safely recovers interrupted UI.
export default function StripeRedirect() {
  return (
    <RoleGuard>
      <Redirect href="/(auth)/login" />
    </RoleGuard>
  );
}
