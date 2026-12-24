import { useAuth } from "@/lib/AuthProvider";
import { useRouter, useSegments } from "expo-router";
import { useEffect } from "react";

/**
 * "Protected route" guard — runs at the root of the app.
 *
 * This decides who is allowed to see which screens:
 *
 *   PUBLIC  (anyone)   ->  /(auth)   welcome, login, signup, forgot-password
 *   PUBLIC  (anyone)   ->  /reset-password  (recovery token sets the session)
 *   PUBLIC  (anyone)   ->  /store/...  the customer storefront
 *   PRIVATE (vendors)  ->  everything else (dashboard, products,
 *                          orders, profile, add/edit product, ...)
 *
 * How it works:
 *   - Not logged in + landed on a private screen  -> send to login
 *   - Logged in + sitting on the login/signup     -> send to dashboard
 */
export function useProtectedRoute() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Wait until we KNOW whether someone is logged in before redirecting,
    // so we never flash the wrong screen.
    if (loading) return;

    const currentGroup = segments[0];

    // The storefront is open to everyone (customers never log in).
    const isStorefront = currentGroup === "store";

    // Welcome / login / signup / forgot-password are open to everyone too.
    const isAuthGroup = currentGroup === "(auth)";

    // Password reset is allowed with the temporary recovery session.
    const isResetPassword = currentGroup === "reset-password";

    // The splash screen (the very first screen, no group) decides where
    // to go by itself, so the guard leaves it alone.
    const isSplash = !currentGroup;
    if (isSplash || isResetPassword) return;

    const isLoggedIn = session != null;

    // ---- Logged-out visitor ----
    // Only public screens are allowed. Anything else -> go log in.
    if (!isLoggedIn) {
      if (!isAuthGroup && !isStorefront) {
        router.replace("/(auth)");
      }
      return;
    }

    // ---- Logged-in vendor ----
    // Don't sit on the login/signup screens anymore.
    if (isAuthGroup && segments[1] !== "forgot-password") {
      router.replace("/(tabs)");
    }
  }, [session, loading, segments, router]);
}