import React, { useCallback, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useOrders } from "../../src/api/useOrders";
import { useSession } from "../../src/auth/SessionProvider";
import { Button, Feedback, styles } from "../../src/components/ui";
import type { User } from "../../src/types";
export default function AdminOrders() {
  const { api, logout } = useSession();
  const orders = useOrders();
  const [agents, setAgents] = useState<User[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setLoading(true);
      setError("");
      api<User[]>("/agents", undefined, controller.signal)
        .then((rows) => {
          if (!controller.signal.aborted) setAgents(rows);
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted)
            setError(
              err instanceof Error ? err.message : "Agents failed to load",
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
      return () => controller.abort();
    }, [api, revision]),
  );
  async function assign(id: number) {
    if (!selected) {
      setError("Choose an agent first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/orders/${id}/assign`, { agentId: selected });
      orders.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Assignment failed. Retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={styles.page}>
      <Text style={styles.label}>Choose an agent</Text>
      {loading ? (
        <Feedback loading />
      ) : agents.length === 0 ? (
        <Text>No agents. Run the local seed command.</Text>
      ) : (
        <FlatList
          horizontal
          data={agents}
          keyExtractor={(item) => String(item.id)}
          style={{ maxHeight: 58 }}
          renderItem={({ item }) => (
            <View style={{ marginRight: 8 }}>
              <Button
                title={`${selected === item.id ? "Selected: " : ""}${item.name}`}
                quiet={selected !== item.id}
                onPress={() => setSelected(item.id)}
              />
            </View>
          )}
        />
      )}
      {!!error && (
        <Feedback
          message={error}
          action={() => {
            setRevision((n) => n + 1);
            orders.refresh();
          }}
        />
      )}
      <FlatList
        data={orders.orders}
        keyExtractor={(item) => String(item.id)}
        refreshing={orders.loading}
        onRefresh={orders.refresh}
        onEndReached={orders.loadMore}
        ListHeaderComponent={
          orders.error ? (
            <Feedback message={orders.error} action={orders.refresh} />
          ) : null
        }
        ListEmptyComponent={
          <Feedback loading={orders.loading} message="No orders yet." />
        }
        renderItem={({ item }) => (
          <View style={[styles.card, { marginBottom: 12 }]}>
            <Text style={styles.label}>
              #{item.id} / {item.status}
            </Text>
            <Text>{item.item}</Text>
            <Text>{item.address}</Text>
            {item.status === "PAID" && (
              <Button
                title="Assign selected agent"
                disabled={busy || !selected}
                onPress={() => {
                  void assign(item.id);
                }}
              />
            )}
          </View>
        )}
      />
      <Button
        title="Sign out"
        quiet
        onPress={() => {
          void logout().catch(() => setError("Sign out failed. Retry."));
        }}
      />
    </View>
  );
}
