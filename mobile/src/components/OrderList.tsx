import React, { memo, useCallback } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import type { ListRenderItemInfo } from "react-native";
import { router } from "expo-router";
import { useOrders } from "../api/useOrders";
import type { Order } from "../types";
import { Button, Feedback, styles } from "./ui";
const OrderRow = memo(function OrderRow({
  order,
  onSelect,
}: {
  order: Order;
  onSelect: (id: number) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.id}: ${order.item}`}
      onPress={() => onSelect(order.id)}
      style={[styles.card, { marginBottom: 12 }]}
    >
      <Text style={styles.label}>
        #{order.id} / {order.status}
      </Text>
      <Text style={{ fontSize: 18, fontWeight: "600" }}>{order.item}</Text>
      <Text style={styles.subtitle}>{order.address}</Text>
      <Text>INR {(order.amount / 100).toFixed(2)}</Text>
    </Pressable>
  );
});
export function OrderListView({
  orders,
  loading,
  error,
  refresh,
  onSelect,
  loadMore,
}: {
  orders: Order[];
  loading: boolean;
  error: string;
  refresh: () => void;
  onSelect: (id: number) => void;
  loadMore?: () => void;
}) {
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Order>) => (
      <OrderRow order={item} onSelect={onSelect} />
    ),
    [onSelect],
  );
  return (
    <FlatList
      data={orders}
      keyExtractor={(item) => String(item.id)}
      renderItem={renderItem}
      refreshing={loading}
      onRefresh={refresh}
      onEndReached={loadMore}
      onEndReachedThreshold={0.3}
      ListHeaderComponent={
        error ? <Feedback message={error} action={refresh} /> : null
      }
      ListEmptyComponent={
        <Feedback
          loading={loading}
          message={
            error ? "Pull down or retry to load orders." : "No orders yet."
          }
        />
      }
      contentContainerStyle={{ paddingBottom: 24 }}
    />
  );
}
export function OrderList({ agent = false }: { agent?: boolean }) {
  const state = useOrders();
  const select = useCallback(
    (id: number) =>
      router.push(
        agent
          ? { pathname: "/(agent)/assigned/[id]", params: { id } }
          : { pathname: "/(customer)/orders/[id]", params: { id } },
      ),
    [agent],
  );
  return (
    <View style={styles.page}>
      {!agent && (
        <Button
          title="Place an order"
          onPress={() => router.push("/(customer)/orders/new")}
        />
      )}
      <OrderListView {...state} onSelect={select} />
    </View>
  );
}
