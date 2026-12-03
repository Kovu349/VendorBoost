import Button from "@/components/ui/Button";
import { colors } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";

const points = [
  "Add products in under a minute",
  "Customers order on your link",
  "Chat with buyers on WhatsApp",
];

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      {/* To show a product photo here instead of the logo:
          add welcome-product.jpg to assets/images and change the require() below. */}
      <View style={styles.hero}>
        <Image
          source={require("../../assets/images/Vendorboost-mark.png")}
          style={styles.heroImage}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>Sell from your phone. Share one link.</Text>

      {points.map((point) => (
        <View key={point} style={styles.pointRow}>
          <View style={styles.checkCircle}>
            <Feather name="check" size={16} color={colors.primary} />
          </View>
          <Text style={styles.pointText}>{point}</Text>
        </View>
      ))}

      <View style={styles.buttons}>
        <Button
          title="Create my store"
          onPress={() => router.push("/(auth)/signup")}
        />
        <Button
          title="I already have an account"
          variant="secondary"
          onPress={() => router.push("/(auth)/login")}
        />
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

  hero: {
    height: 200,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },

  heroImage: {
    width: 75,
    height: 97,
  },

  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 20,
  },

  pointRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  pointText: {
    fontSize: 16,
    color: colors.text,
  },

  buttons: {
    marginTop: "auto",
    gap: 12,
  },
});
