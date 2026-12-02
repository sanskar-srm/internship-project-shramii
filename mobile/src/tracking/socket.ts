import { API_URL } from "../api/client";
import type { Order, Point } from "../types";
export type ConnectionState =
  | "Connecting"
  | "Connected"
  | "Reconnecting"
  | "Offline"
  | "Paused"
  | "Disconnected";
export function connectTracking(
  token: string,
  orderId: number,
  onOrder: (order: Order) => void,
  onState: (state: ConnectionState) => void,
  onUnauthorized: () => void,
) {
  let socket: WebSocket | null = null;
  let stopped = false;
  let attempt = 0;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let handshake: ReturnType<typeof setTimeout> | undefined;
  let authenticated = false;
  function open() {
    if (stopped) return;
    onState(attempt ? "Reconnecting" : "Connecting");
    authenticated = false;
    socket = new WebSocket(`${API_URL.replace(/^http/, "ws")}/tracking`);
    const current = socket;
    handshake = setTimeout(() => current.close(), 10000);
    current.onopen = () =>
      current.send(JSON.stringify({ type: "auth", token, orderId }));
    current.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as {
          type?: string;
          order?: Order;
        };
        if (data.type === "order" && data.order?.id === orderId) {
          clearTimeout(handshake);
          if (!authenticated) {
            attempt = 0;
            authenticated = true;
            onState("Connected");
          }
          onOrder(data.order);
        }
      } catch {
        current.close();
      }
    };
    current.onerror = () => current.close();
    current.onclose = (event) => {
      clearTimeout(handshake);
      authenticated = false;
      if (stopped) return;
      if (event.code === 4001) {
        onUnauthorized();
        return;
      }
      if (event.code === 1008 || attempt >= 6) {
        onState("Disconnected");
        return;
      }
      onState("Reconnecting");
      reconnect = setTimeout(open, Math.min(1000 * 2 ** attempt++, 15000));
    };
  }
  open();
  return {
    send: (point: Point) => {
      if (!authenticated || socket?.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify({ type: "location", ...point }));
      return true;
    },
    close: () => {
      stopped = true;
      clearTimeout(reconnect);
      clearTimeout(handshake);
      socket?.close();
    },
  };
}
