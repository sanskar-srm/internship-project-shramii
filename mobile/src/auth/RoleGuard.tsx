import React from "react";
import { Redirect } from "expo-router";
import { useSession } from "./SessionProvider";
import { Feedback } from "../components/ui";
import type { Role } from "../types";
export const homeFor = (role: Role) =>
  role === "AGENT"
    ? ("/(agent)/assigned" as const)
    : role === "ADMIN"
      ? ("/(admin)/orders" as const)
      : ("/(customer)/orders" as const);
export function RoleGuard({
  role,
  children,
}: {
  role?: Role;
  children: React.ReactNode;
}) {
  const { session, loading, bootstrapError, retry, logout } = useSession();
  if (loading) return <Feedback loading />;
  if (bootstrapError)
    return (
      <Feedback
        message={bootstrapError}
        action={retry}
        secondary={() => {
          void logout().then(retry).catch(retry);
        }}
      />
    );
  if (!session)
    return role ? <Redirect href="/(auth)/login" /> : <>{children}</>;
  if (!role || session.user.role !== role)
    return <Redirect href={homeFor(session.user.role)} />;
  return <>{children}</>;
}
