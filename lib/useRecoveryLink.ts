import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Linking, Platform } from "react-native";

// On the web, Supabase reads the recovery tokens from the URL by itself
// (detectSessionInUrl in lib/supabase.ts). On the phone we have to do it:
// read the tokens from the deep link, sign in, then open reset-password.
function useRecoveryLink() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === "web") return;

    async function handleUrl(url: string) {
      // Tokens arrive after "#" (implicit flow) or "?" depending on setup.
      const raw = url.includes("#") ? url.split("#")[1] : url.split("?")[1];
      if (!raw) return;

      const params = new URLSearchParams(raw);
      if (params.get("type") !== "recovery") return;

      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");
      if (!access_token || !refresh_token) return;

      const { error } = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (!error) {
        router.replace("/reset-password");
      }
    }

    const subscription = Linking.addEventListener("url", ({ url }) => {
      void handleUrl(url);
    });

    Linking.getInitialURL().then((url) => {
      if (url) void handleUrl(url);
    });

    return () => subscription.remove();
  }, [router]);
}

export default useRecoveryLink;
