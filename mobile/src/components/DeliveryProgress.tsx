import React from "react";
import { Text, View } from "react-native";
import type { Order } from "../types";
import { colors, styles } from "./ui";
export function DeliveryProgress({ order }: { order: Pick<Order, 'status' | 'onWayAt'> }) {
  const step =
    order.status === "DELIVERED"
      ? 2
      : order.status === "ASSIGNED"
        ? order.onWayAt
          ? 1
          : 0
        : -1;
  const labels = ["Agent assigned", "Agent is on the way", "Delivered"];
  return (
    <View style={styles.card}>
      <Text style={styles.label}>Delivery progress</Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Delivery progress"
        accessibilityValue={{
          min: 0,
          max: 3,
          now: step + 1,
          text: step < 0 ? "Waiting for agent assignment" : labels[step],
        }}
        style={{ gap: 14 }}
      >
        {labels.map((label, index) => (
          <View
            key={label}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: index <= step ? colors.primary : colors.border,
              }}
            >
              <Text
                style={{
                  color: index <= step ? "white" : colors.muted,
                  fontWeight: "700",
                }}
              >
                {index < step || step === 2 ? "\u2713" : index + 1}
              </Text>
            </View>
            <Text
              style={{
                color: index <= step ? colors.ink : colors.muted,
                fontWeight: index === step ? "700" : "400",
                flex: 1,
              }}
            >
              {label}
            </Text>
          </View>
        ))}
        <View
          style={{
            height: 6,
            backgroundColor: colors.border,
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 6,
              width: `${((step + 1) / 3) * 100}%`,
              backgroundColor: colors.primary,
            }}
          />
        </View>
      </View>
      {step < 0 && (
        <Text style={styles.subtitle}>Waiting for agent assignment.</Text>
      )}
    </View>
  );
}
