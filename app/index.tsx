import { useAuth } from "@/lib/AuthProvider";
import { colors } from "@/lib/theme";
import { router } from "expo-router";
import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

export default function SplashScreen() {
  const { session, loading } = useAuth();

  useEffect(() => {
    // Wait until we know if someone is logged in.
    if (loading) return;

    // Show the splash for 1.5 seconds, then go to the right place.
    const timer = setTimeout(() => {
      router.replace(session ? "/(tabs)" : "/(auth)");
    }, 1500);

    // If this screen closes early, cancel the timer.
    return () => clearTimeout(timer);
  }, [loading, session]);

  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        <Image
          source={require("../assets/images/Vendorboost.png")}
          style={styles.logo}
        />
      </View>

      <Text style={styles.title}>VendorBoost</Text>
      <Text style={styles.tagline}>Your store, in your pocket.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  logoBox: {
    width: 120,
    height: 120,
    borderRadius: 32,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },

  logo: {
    width: 96,
    height: 96,
  },

  title: {
    fontSize: 34,
    fontWeight: "bold",
    color: "white",
  },

  tagline: {
    fontSize: 16,
    color: colors.successBg,
    marginTop: 8,
  },
});
