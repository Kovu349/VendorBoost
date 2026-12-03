import { Stack } from "expo-router";
import { Platform } from "react-native";

export default function StoreLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#F8FAF8" },
      }}
    >
      <Stack.Screen
        name="[slug]"
        options={{
          // For web: set the page title for SEO
          ...(Platform.OS === "web" && {
            title: "VendorBoost Store",
          }),
        }}
      />
    </Stack>
  );
}