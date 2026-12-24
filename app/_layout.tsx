import { AuthProvider } from "@/lib/AuthProvider";
import { Stack } from "expo-router";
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
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
