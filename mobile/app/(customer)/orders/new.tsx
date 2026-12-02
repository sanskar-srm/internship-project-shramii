import React, { useState } from "react";
import { ScrollView, Text } from "react-native";
import { router } from "expo-router";
import { useSession } from "../../../src/auth/SessionProvider";
import { Button, Field, styles } from "../../../src/components/ui";
import type { Order } from "../../../src/types";
export default function NewOrder() {
  const { api } = useSession();
  const [item, setItem] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function create() {
    if (item.trim().length < 2 || address.trim().length < 5) {
      setError(
        "Enter an item and a delivery address of at least 5 characters.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const order = await api<Order>("/orders", { item, address });
      router.replace({
        pathname: "/(customer)/orders/[id]",
        params: { id: order.id },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Order could not be created. Retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>What are we delivering?</Text>
      <Text style={styles.subtitle}>Demo delivery: INR 199.00 per order.</Text>
      <Field
        label="Item"
        value={item}
        onChangeText={setItem}
        maxLength={100}
        placeholder="e.g. Grocery parcel"
      />
      <Field
        label="Delivery address"
        value={address}
        onChangeText={setAddress}
        maxLength={300}
        multiline
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Button
        title={busy ? "Creating..." : "Create order"}
        disabled={busy}
        onPress={() => {
          void create();
        }}
      />
    </ScrollView>
  );
}
