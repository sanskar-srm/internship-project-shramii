import React, { useCallback, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSession } from "../../../src/auth/SessionProvider";
import { Button, Feedback, styles } from "../../../src/components/ui";
import { StripeCheckout } from "../../../src/components/PaymentButton";
import type { Order } from "../../../src/types";
export default function CheckoutPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [mode, setMode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("UPI");
  const [revision, setRevision] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const task = new AbortController();
      setLoading(true);
      setError("");
      Promise.all([
        api<Order>(`/orders/${id}`, undefined, task.signal),
        api<{ mode: string }>("/payment-mode", undefined, task.signal),
      ])
        .then(([row, config]) => {
          if (!task.signal.aborted) {
            setOrder(row);
            setMode(config.mode);
          }
        })
        .catch((err: unknown) => {
          if (!task.signal.aborted)
            setError(
              err instanceof Error ? err.message : "Checkout unavailable",
            );
        })
        .finally(() => {
          if (!task.signal.aborted) setLoading(false);
        });
      return () => task.abort();
    }, [api, id, revision]),
  );
  function result(outcome: string) {
    router.replace({
      pathname: "/(customer)/orders/confirmation",
      params: { id, result: outcome },
    });
  }
  async function simulate(outcome: "success" | "failure") {
    setBusy(true);
    setError("");
    try {
      await api(`/orders/${id}/demo-payment`, { outcome });
      result("success");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not confirm. Retry.",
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
      <Text style={styles.title}>Payment</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Order #{order.id}</Text>
        <Text>{order.item}</Text>
        <Text style={styles.subtitle}>{order.address}</Text>
        <Text style={styles.title}>INR {(order.amount / 100).toFixed(2)}</Text>
      </View>
      {mode === "demo" ? (
        <>
          <Text style={styles.label}>DEMO CHECKOUT</Text>
          <Text style={styles.subtitle}>
            Simulation only. No money is transferred. Do not enter payment
            details.
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {["UPI", "Card"].map((value) => (
              <View key={value} style={{ flex: 1 }}>
                <Button
                  title={value}
                  quiet={method !== value}
                  disabled={busy}
                  onPress={() => setMethod(value)}
                />
              </View>
            ))}
          </View>
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <Button
            title={busy ? "Confirming..." : `Complete demo payment (${method})`}
            disabled={busy || order.status !== "CREATED"}
            onPress={() => {
              void simulate("success");
            }}
          />
          <Button
            title="Simulate declined payment"
            quiet
            disabled={busy || order.status !== "CREATED"}
            onPress={() => {
              void simulate("failure");
            }}
          />
          <Button
            title="Cancel payment"
            quiet
            disabled={busy}
            onPress={() => result("cancelled")}
          />
          {order.status !== "CREATED" && (
            <Button
              title="View confirmation"
              onPress={() => result("success")}
            />
          )}
        </>
      ) : process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith(
          "pk_test_",
        ) ? (
        <StripeCheckout
          order={order}
          onOrder={(row) => {
            setOrder(row);
            router.replace({
              pathname: "/(customer)/orders/[id]",
              params: { id },
            });
          }}
        />
      ) : (
        <Feedback message="Stripe test keys are required. Configure them or enable server demo mode." />
      )}
    </ScrollView>
  );
}
