import React, { useState } from "react";
import { Text, View } from "react-native";
import { useStripe } from "@stripe/stripe-react-native";
import { useSession } from "../auth/SessionProvider";
import { Button, styles } from "./ui";
import type { Order } from "../types";
function Checkout({
  order,
  onOrder,
}: {
  order: Order;
  onOrder: (order: Order) => void;
}) {
  const { api } = useSession();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function verify() {
    setBusy(true);
    setMessage("");
    try {
      onOrder(await api<Order>(`/orders/${order.id}/verify-payment`, {}));
      setMessage("Test payment confirmed. Your order is paid.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Payment confirmation failed. Retry verification.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const { clientSecret } = await api<{ clientSecret: string }>(
        `/orders/${order.id}/payment`,
        {},
      );
      const initialized = await initPaymentSheet({
        merchantDisplayName: "Shramii (Test)",
        paymentIntentClientSecret: clientSecret,
        returnURL: "shramii://stripe-redirect",
      });
      if (initialized.error) throw new Error(initialized.error.message);
      const result = await presentPaymentSheet();
      if (result.error) {
        setMessage(
          result.error.code === "Canceled"
            ? "Payment cancelled. You can try again."
            : result.error.message,
        );
        return;
      }
      onOrder(await api<Order>(`/orders/${order.id}/verify-payment`, {}));
      setMessage("Test payment confirmed. Your order is paid.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Checkout failed. Retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Button
        title={busy ? "Please wait..." : "Pay INR 199.00 (test)"}
        disabled={busy}
        onPress={() => {
          void pay();
        }}
      />
      <Button
        title="Check payment result"
        disabled={busy}
        quiet
        onPress={() => {
          void verify();
        }}
      />
      {!!message && (
        <Text accessibilityRole="alert" style={styles.subtitle}>
          {message}
        </Text>
      )}
    </View>
  );
}
export function PaymentButton(props: {
  order: Order;
  onOrder: (order: Order) => void;
}) {
  if (!process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_test_"))
    return (
      <Text style={styles.error}>
        Checkout requires a Stripe test publishable key and a development build.
        Add the key to mobile/.env, then restart.
      </Text>
    );
  return <Checkout {...props} />;
}
