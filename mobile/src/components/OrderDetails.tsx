import React, { useCallback, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSession } from "../auth/SessionProvider";
import { useTracking } from "../tracking/useTracking";
import type { Order } from "../types";
import { Button, Feedback, styles } from "./ui";
import { LiveMap } from "./LiveMap";
import { PaymentButton } from "./PaymentButton";
import { DeliveryProgress } from "./DeliveryProgress";
export function OrderDetails({ agent = false }: { agent?: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [revision, setRevision] = useState(0);
  const tracking = useTracking(order, setOrder, sharing);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setLoading(true);
      setError("");
      setOrder(null);
      setSharing(false);
      if (!/^[1-9]\d*$/.test(id ?? "")) {
        setError("Invalid order ID");
        setLoading(false);
        return;
      }
      api<Order>(`/orders/${id}`, undefined, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setOrder(result);
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted)
            setError(
              err instanceof Error ? err.message : "Could not load order",
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
      return () => controller.abort();
    }, [id, api, revision]),
  );
  async function deliver() {
    setBusy(true);
    setError("");
    try {
      setOrder(await api<Order>(`/orders/${id}/deliver`, {}));
      setSharing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark delivered");
    } finally {
      setBusy(false);
    }
  }
  async function startDelivery() {
    setBusy(true);
    setError("");
    try {
      setOrder(await api<Order>(`/orders/${id}/on-the-way`, {}));
      setSharing(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start delivery. Retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Feedback loading />;
  if (!order)
    return (
      <Feedback
        message={error || "Order unavailable"}
        action={() => setRevision((n) => n + 1)}
      />
    );
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Order #{order.id}</Text>
      <View style={styles.card}>
        <Text style={styles.label}>{order.status}</Text>
        <Text style={{ fontSize: 20 }}>{order.item}</Text>
        <Text style={styles.subtitle}>{order.address}</Text>
        <Text>INR {(order.amount / 100).toFixed(2)}</Text>
      </View>
      {!!error && (
        <Feedback message={error} action={() => setRevision((n) => n + 1)} />
      )}
      <DeliveryProgress order={order} />
      {order.status === "PAID" && (
        <Text style={styles.subtitle}>
          Payment confirmed. Waiting for an admin to assign your agent.
        </Text>
      )}
      {!agent && order.status === "CREATED" && (
        <PaymentButton order={order} onOrder={setOrder} />
      )}
      {order.status !== "DELIVERED" && (
        <View style={{ gap: 8 }}>
          <Text style={styles.subtitle}>Tracking: {tracking.connection}</Text>
          <Button title="Reconnect tracking" quiet onPress={tracking.retry} />
        </View>
      )}
      <LiveMap
        latitude={order.latitude}
        longitude={order.longitude}
        locationAt={order.locationAt}
      />
      {!!tracking.permissionError && (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {tracking.permissionError}
          </Text>
          <Button
            title="Open app settings"
            quiet
            onPress={() => {
              void Linking.openSettings();
            }}
          />
          <Button title="Retry permission" quiet onPress={tracking.retry} />
        </>
      )}
      {agent && order.status === "ASSIGNED" && (
        <>
          {!order.onWayAt && (
            <Button
              title={busy ? "Saving..." : "I am on the way"}
              disabled={busy}
              onPress={() => {
                void startDelivery();
              }}
            />
          )}
          <Button
            title={
              sharing ? "Pause location sharing" : "Start location sharing"
            }
            onPress={() => setSharing((value) => !value)}
          />
          <Button
            title={busy ? "Saving..." : "Mark delivered"}
            quiet
            disabled={busy}
            onPress={() => {
              void deliver();
            }}
          />
        </>
      )}
      {order.status === "DELIVERED" && (
        <Text style={styles.label}>
          Delivered. Location sharing has stopped.
        </Text>
      )}
      <Button
        title="Refresh order"
        quiet
        onPress={() => setRevision((n) => n + 1)}
      />
    </ScrollView>
  );
}
