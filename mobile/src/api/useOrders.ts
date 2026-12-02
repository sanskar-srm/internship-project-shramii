import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useSession } from "../auth/SessionProvider";
import type { Order } from "../types";
export function useOrders() {
  const { api } = useSession();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const load = useCallback(
    async (next = 1) => {
      if (busy.current && next > 1) return;
      controller.current?.abort();
      const task = new AbortController();
      controller.current = task;
      busy.current = true;
      setLoading(true);
      setError("");
      try {
        const rows = await api<Order[]>(
          `/orders?page=${next}`,
          undefined,
          task.signal,
        );
        if (task.signal.aborted) return;
        setOrders((previous) =>
          next === 1
            ? rows
            : [
                ...previous,
                ...rows.filter(
                  (row) => !previous.some((old) => old.id === row.id),
                ),
              ],
        );
        setPage(next);
        setMore(rows.length === 50);
      } catch (err) {
        if (!task.signal.aborted)
          setError(
            err instanceof Error ? err.message : "Orders could not load",
          );
      } finally {
        if (!task.signal.aborted) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [api],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        controller.current?.abort();
        busy.current = false;
      };
    }, [load]),
  );
  return {
    orders,
    loading,
    error,
    refresh: () => {
      void load();
    },
    loadMore: () => {
      if (more && !busy.current) void load(page + 1);
    },
  };
}
