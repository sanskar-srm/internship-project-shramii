import type { ExpoConfig } from "expo/config";
const config: ExpoConfig = {
  name: "Shramii",
  slug: "shramii",
  scheme: "shramii",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  android: { package: "com.shramii.assignment" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    ["expo-build-properties", { android: { usesCleartextTraffic: true } }],
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Allow Shramii to share your location during an active delivery.",
      },
    ],
    ["@stripe/stripe-react-native", { enableGooglePay: false }],
    [
      "react-native-maps",
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "" },
    ],
  ],
};
export default config;
