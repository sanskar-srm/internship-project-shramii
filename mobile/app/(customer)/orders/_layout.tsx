import React from "react";
import { Stack } from "expo-router";
export default function OrdersLayout() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Orders" }}>
      <Stack.Screen name="index" options={{ title: "My orders" }} />
      <Stack.Screen name="new" options={{ title: "New order" }} />
      <Stack.Screen name="[id]" options={{ title: "Order details" }} />
      <Stack.Screen name="checkout" options={{ title: "Payment" }} />
      <Stack.Screen
        name="confirmation"
        options={{ title: "Confirmation", headerBackVisible: false }}
      />
    </Stack>
  );
}
