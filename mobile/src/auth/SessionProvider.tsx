import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as SecureStore from "expo-secure-store";
import { ApiError, request } from "../api/client";
import type { Session, User } from "../types";
interface Auth {
  session: Session | null;
  loading: boolean;
  bootstrapError: string;
  authenticate: (
    path: "login" | "signup",
    data: Record<string, string>,
  ) => Promise<void>;
  logout: () => Promise<void>;
  retry: () => void;
  api: <T>(path: string, body?: unknown, signal?: AbortSignal) => Promise<T>;
}
const Context = createContext<Auth | null>(null);
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const logout = useCallback(async () => {
    generation.current++;
    setSession(null);
    await SecureStore.deleteItemAsync("shramii-token");
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setBootstrapError("");
    (async () => {
      try {
        const token = await SecureStore.getItemAsync("shramii-token");
        if (!token) return;
        const user = await request<User>("/auth/me", token);
        if (active) setSession({ user, token });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await logout();
        else if (active)
          setBootstrapError(
            error instanceof Error
              ? error.message
              : "Could not restore session",
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [attempt, logout]);
  const authenticate = useCallback(
    async (path: "login" | "signup", data: Record<string, string>) => {
      const result = await request<Session>(`/auth/${path}`, undefined, data);
      await SecureStore.setItemAsync("shramii-token", result.token);
      generation.current++;
      setSession(result);
    },
    [],
  );
  const api = useCallback(
    async <T,>(path: string, body?: unknown, signal?: AbortSignal) => {
      const current = generation.current;
      try {
        return await request<T>(path, session?.token, body, signal);
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          generation.current === current
        )
          await logout();
        throw error;
      }
    },
    [session?.token, logout],
  );
  return (
    <Context.Provider
      value={{
        session,
        loading,
        bootstrapError,
        authenticate,
        logout,
        api,
        retry: () => setAttempt((n) => n + 1),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error("SessionProvider is missing");
  return context;
}
