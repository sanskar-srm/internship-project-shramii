import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { RoleGuard } from "../auth/RoleGuard";
import { colors } from "./ui";
export function RoleTabs({ agent = false }: { agent?: boolean }) {
  return (
    <RoleGuard role={agent ? "AGENT" : "CUSTOMER"}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          headerTitleStyle: { color: colors.ink },
        }}
      >
        <Tabs.Screen
          name={agent ? "assigned" : "orders"}
          options={{
            title: agent ? "Assigned" : "Orders",
            headerShown: false,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="cube-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="account"
          options={{
            title: "Account",
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-outline" size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </RoleGuard>
  );
}
