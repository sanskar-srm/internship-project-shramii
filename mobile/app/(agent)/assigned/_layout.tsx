import React from "react";
import { Stack } from "expo-router";
export default function AssignedLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Assigned deliveries" }} />
      <Stack.Screen name="[id]" options={{ title: "Delivery details" }} />
    </Stack>
  );
}
