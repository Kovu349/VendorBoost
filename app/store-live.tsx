import Button from "@/components/ui/Button";
import StepBar from "@/components/ui/StepBar";
import { STORE_BASE_URL } from "@/lib/config";
import { colors, radius } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { Linking, StyleSheet, Text, View } from "react-native";

export default function StoreLiveScreen() {
  // business-setup sends us the slug when it opens this screen
  const { slug } = useLocalSearchParams<{ slug: string }>();

  const storeLink = `${STORE_BASE_URL}/store/${slug}`;

  function shareOnWhatsApp() {
    const message = `Check out my store on VendorBoost: ${storeLink}`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
  }

  function addFirstProduct() {
    // Go to the dashboard first, then open Add Product on top of it,
    // so the back button returns to the dashboard.
    router.replace("/(tabs)");
    router.push("/add-product");
  }

  return (
    <View style={styles.container}>
      <StepBar step={3} />

      <View style={styles.center}>
        <View style={styles.checkCircle}>
          <Feather name="check" size={44} color="white" />
        </View>

        <Text style={styles.title}>Your store is live</Text>
        <Text style={styles.subtitle}>
          Share your link so customers can find you.
        </Text>

        <View style={styles.linkCard}>
          <Text style={styles.linkText} selectable>
            {storeLink}
          </Text>
        </View>
      </View>

      <View style={styles.buttons}>
        <Button
          title="Share on WhatsApp"
          icon="share-2"
          onPress={shareOnWhatsApp}
        />
        <Button
          title="Add my first product"
          icon="plus"
          variant="secondary"
          onPress={addFirstProduct}
        />
        <Text style={styles.skip} onPress={() => router.replace("/(tabs)")}>
          Skip for now
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 72,
    paddingBottom: 32,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  checkCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.text,
  },

  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: "center",
  },

  linkCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    marginTop: 24,
    alignSelf: "stretch",

    // shadow (iOS + Android)
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  linkText: {
    fontSize: 14,
    color: colors.text,
    textAlign: "center",
  },

  buttons: {
    gap: 12,
  },

  skip: {
    textAlign: "center",
    fontSize: 15,
    color: colors.textSecondary,
    paddingVertical: 12,
  },
});
