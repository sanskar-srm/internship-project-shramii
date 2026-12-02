import { useCallback, useState } from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import * as Network from "expo-network";
import { useFocusEffect } from "expo-router";
import { useSession } from "../auth/SessionProvider";
import { shouldSend } from "./distance";
import { connectTracking } from "./socket";
import type { ConnectionState } from "./socket";
import type { Order, Point } from "../types";
export function useTracking(
  order: Order | null,
  onOrder: (order: Order) => void,
  sharing: boolean,
) {
  const { session, logout } = useSession();
  const [connection, setConnection] = useState<ConnectionState>("Paused");
  const [permissionError, setPermissionError] = useState("");
  const [retry, setRetry] = useState(0);
  const orderId = order?.id;
  const status = order?.status;
  const role = session?.user.role;
  useFocusEffect(
    useCallback(() => {
      if (!session || !orderId || status === "DELIVERED") {
        setConnection("Paused");
        return;
      }
      let active = true;
      let online = true;
      let generation = 0;
      let client: ReturnType<typeof connectTracking> | null = null;
      let timer: ReturnType<typeof setInterval> | undefined;
      let lastPoint: Point | null = null;
      function stop() {
        generation++;
        clearInterval(timer);
        client?.close();
        client = null;
        setConnection("Paused");
      }
      async function start() {
        stop();
        if (!active || AppState.currentState !== "active") return;
        if (!online) {
          setConnection("Offline");
          return;
        }
        const task = generation;
        client = connectTracking(
          session!.token,
          orderId!,
          onOrder,
          (state) => {
            if (state === "Connected") lastPoint = null;
            setConnection(state);
          },
          () => {
            void logout();
          },
        );
        if (role !== "AGENT" || !sharing || status !== "ASSIGNED") return;
        try {
          setPermissionError("");
          const permission = await Location.requestForegroundPermissionsAsync();
          if (!active || task !== generation) return;
          if (!permission.granted) {
            setPermissionError(
              "Location permission denied. Open app settings to allow it, then retry sharing.",
            );
            return;
          }
          let reading = false;
          const tick = async () => {
            if (reading || !active || task !== generation) return;
            reading = true;
            try {
              const location = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              });
              if (!active || task !== generation) return;
              const point = {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              };
              if (shouldSend(lastPoint, point) && client?.send(point))
                lastPoint = point;
              setPermissionError("");
            } catch {
              if (active && task === generation)
                setPermissionError(
                  "GPS unavailable. Enable device location and retry.",
                );
            } finally {
              reading = false;
            }
          };
          void tick();
          timer = setInterval(() => {
            void tick();
          }, 4000);
        } catch {
          if (active && task === generation)
            setPermissionError(
              "Location permission could not be requested. Retry.",
            );
        }
      }
      const appListener = AppState.addEventListener("change", (state) => {
        if (state === "active") void start();
        else stop();
      });
      const networkListener = Network.addNetworkStateListener((state) => {
        const next =
          state.isConnected !== false && state.isInternetReachable !== false;
        if (next === online) return;
        online = next;
        if (online) void start();
        else {
          stop();
          setConnection("Offline");
        }
      });
      void start();
      return () => {
        active = false;
        stop();
        appListener.remove();
        networkListener.remove();
      };
    }, [session, orderId, status, role, sharing, onOrder, logout, retry]),
  );
  return { connection, permissionError, retry: () => setRetry((n) => n + 1) };
}
