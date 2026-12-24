import { AuthProvider } from "@/lib/AuthProvider";
import { Stack } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useProtectedRoute } from "@/lib/useProtectedRoute";
import useRecoveryLink from "@/lib/useRecoveryLink";

// This inner component lives inside AuthProvider (so it can read the
// login state) and applies the protected-route guard to every screen.
function RootNavigator() {
  useRecoveryLink();
  useProtectedRoute();

  return (
    <Stack
      screenOptions={{
        contentStyle: {
          backgroundColor: "#fff",
        },
        headerShown: false,
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
