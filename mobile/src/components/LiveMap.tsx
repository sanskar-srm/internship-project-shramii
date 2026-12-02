import React, { memo } from "react";
import { Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import type { Order } from "../types";
import { styles } from "./ui";
export const LiveMap = memo(function LiveMap({
  latitude,
  longitude,
  locationAt,
}: Pick<Order, "latitude" | "longitude" | "locationAt">) {
  if (latitude === null || longitude === null)
    return (
      <Text style={styles.subtitle}>
        Waiting for the agent's first location. Tracking starts after assignment
        and sharing permission.
      </Text>
    );
  const coordinate = { latitude, longitude };
  return (
    <View style={{ gap: 8 }}>
      <MapView
        style={{ height: 270, borderRadius: 12 }}
        region={{ ...coordinate, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
      >
        <Marker coordinate={coordinate} title="Delivery agent" />
      </MapView>
      <Text style={styles.subtitle}>
        Latest point:{" "}
        {locationAt ? new Date(locationAt).toLocaleTimeString() : "unknown"}.
        The marker may be stale when sharing is paused.
      </Text>
    </View>
  );
});
