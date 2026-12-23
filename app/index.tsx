import { useAuth } from "@/lib/AuthProvider";
import { colors } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import { Asset } from "expo-asset";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";

const logoAsset = require("../assets/images/Vendorboost.png");

export default function SplashScreen() {
  const { session, loading } = useAuth();
  const isWeb = Platform.OS === "web";
  const [logoReady, setLogoReady] = useState(false);

  // Pre-cache the logo image so it appears instantly with no loading flash
  useEffect(() => {
    Asset.fromModule(logoAsset).downloadAsync().then(() => setLogoReady(true));
  }, []);

  // Wait until both auth and the logo are ready, then navigate
  useEffect(() => {
    if (isWeb) return;
    if (loading || !logoReady) return;

    const timer = setTimeout(() => {
      router.replace(session ? "/(tabs)" : "/(auth)");
    }, 1500);

    return () => clearTimeout(timer);
  }, [isWeb, loading, session, logoReady]);

  if (isWeb) {
    return (
      <View style={styles.webContainer}>
        <View style={styles.webCard}>
          <View style={styles.storeIcon}>
            <Feather name="shopping-bag" size={30} color={colors.primary} />
          </View>
          <Text style={styles.webBrand}>VendorBoost</Text>
          <Text style={styles.webTitle}>
            Your vendor&apos;s store is one link away.
          </Text>
          <Text style={styles.webDescription}>
            Open the store link or scan the QR code your vendor shared to
            browse products and place an order. No app download needed.
          </Text>
          <View style={styles.webHint}>
            <Text style={styles.webHintTitle}>Looking for a store?</Text>
            <Text style={styles.webHintText}>
              Each vendor has a unique storefront link. Ask the vendor to share
              their link or QR code with you.
            </Text>
          </View>

          <Pressable
            style={styles.webLogin}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.webLoginText}>Are you a vendor? Log in</Text>
          </Pressable>
        </View>
        <Text style={styles.webFooter}>Powered by VendorBoost</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        {logoReady && <Image source={logoAsset} style={styles.logo} />}
      </View>
      <Text style={styles.title}>VendorBoost</Text>
      <Text style={styles.tagline}>Your store, in your pocket.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  webContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },

  webCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "white",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
  },

  storeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },

  webBrand: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.primary,
    marginBottom: 12,
  },

  webTitle: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "bold",
    color: colors.text,
    textAlign: "center",
  },

  webDescription: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 16,
  },

  webHint: {
    width: "100%",
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    padding: 16,
    marginTop: 24,
  },

  webHintTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 6,
  },

  webHintText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
  },

  webLogin: {
    marginTop: 20,
    paddingVertical: 10,
  },

  webLoginText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },

  webFooter: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 24,
  },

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
    overflow: "hidden",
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
