import React, { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSession } from "../../../src/auth/SessionProvider";
import { Button, Feedback, styles } from "../../../src/components/ui";
export default function ConfirmationPage() {
  const { id, result } = useLocalSearchParams<{ id: string; result: string }>();
  const { api } = useSession();
  const [receipt, setReceipt] = useState<{
    reference: string;
    createdAt: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const task = new AbortController();
      setLoading(true);
      setError("");
      api<{ reference: string; createdAt: string } | null>(
        `/orders/${id}/demo-payment`,
        undefined,
        task.signal,
      )
        .then((row) => {
          if (!task.signal.aborted) setReceipt(row);
        })
        .catch((err: unknown) => {
          if (!task.signal.aborted)
            setError(
              err instanceof Error ? err.message : "Confirmation unavailable",
            );
        })
        .finally(() => {
          if (!task.signal.aborted) setLoading(false);
        });
      return () => task.abort();
    }, [api, id, revision]),
  );
  if (loading) return <Feedback loading />;
  if (error)
    return (
      <Feedback message={error} action={() => setRevision((n) => n + 1)} />
    );
  return (
    <View style={[styles.page, { justifyContent: "center" }]}>
      <Text style={styles.title}>
        {receipt
          ? "Demo payment complete"
          : result === "cancelled"
            ? "Payment cancelled"
            : "Payment not confirmed"}
      </Text>
      <Text style={styles.subtitle}>
        {receipt
          ? "Your simulated payment is recorded. An admin can now assign your delivery."
          : "No payment has been recorded. You can return to checkout and try again."}
      </Text>
      {receipt && (
        <View style={styles.card}>
          <Text style={styles.label}>{receipt.reference}</Text>
          <Text>Order #{id}</Text>
          <Text>{receipt.createdAt} UTC</Text>
        </View>
      )}
      <Text style={styles.subtitle}>Demo only. No money was charged.</Text>
      {!receipt && (
        <Button
          title="Try payment again"
          onPress={() =>
            router.replace({
              pathname: "/(customer)/orders/checkout",
              params: { id },
            })
          }
        />
      )}
      <Button
        title="View order"
        onPress={() =>
          router.replace({
            pathname: "/(customer)/orders/[id]",
            params: { id },
          })
        }
      />
    </View>
  );
}
