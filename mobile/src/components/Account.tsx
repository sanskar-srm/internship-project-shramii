import React, { useState } from "react";
import { Text, View } from "react-native";
import { useSession } from "../auth/SessionProvider";
import { Button, styles } from "./ui";
export function Account() {
  const { session, logout } = useSession();
  const [error, setError] = useState("");
  return (
    <View style={styles.page}>
      <Text style={styles.title}>{session?.user.name}</Text>
      <Text style={styles.subtitle}>{session?.user.email}</Text>
      <Text style={styles.label}>{session?.user.role}</Text>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Button
        title="Sign out"
        onPress={() => {
          void logout().catch(() =>
            setError("Secure storage could not be cleared. Retry sign out."),
          );
        }}
        quiet
      />
    </View>
  );
}
