import { useEffect } from "react";
import { Linking } from "react-native";
import { useStripe } from "@stripe/stripe-react-native";
export function StripeCallback() {
  const { handleURLCallback } = useStripe();
  useEffect(() => {
    void Linking.getInitialURL().then((url) => {
      if (url) void handleURLCallback(url);
    });
    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleURLCallback(url);
    });
    return () => subscription.remove();
  }, [handleURLCallback]);
  return null;
}
