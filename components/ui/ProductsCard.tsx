import { Feather } from "@expo/vector-icons";
import { Image, StyleSheet, Text, View } from "react-native";
import { LOW_STOCK_LIMIT } from "../../lib/config";
import { formatPrice } from "../../lib/countries";
import { colors, radius } from "../../lib/theme";
import StatusBadge from "./StatusBadge";

type ProductCardProps = {
  name: string;
  price: number;
  stock: number;
  image?: string;
  hidden?: boolean;
  currencyCode?: string;
};

export default function ProductCard({
  name,
  price,
  stock,
  image,
  hidden = false,
  currencyCode = "NGN",
}: ProductCardProps) {
  // Decide which stock badge to show
  let stockLabel = `${stock} in stock`;
  let stockTone: "success" | "warning" | "danger" = "success";

  if (stock === 0) {
    stockLabel = "Sold out";
    stockTone = "danger";
  } else if (stock <= LOW_STOCK_LIMIT) {
    stockLabel = `${stock} left`;
    stockTone = "warning";
  }

  return (
    <View style={styles.card}>
      {/* Image */}
      <View style={styles.imageContainer}>
        {image ? (
          <Image source={{ uri: image }} style={styles.image} />
        ) : (
          <Feather name="image" size={24} color={colors.textSecondary} />
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.price}>{formatPrice(price, currencyCode)}</Text>
      </View>

      {/* Badges */}
      <View style={styles.badges}>
        <StatusBadge label={stockLabel} tone={stockTone} />
        {hidden ? <StatusBadge label="Hidden" tone="neutral" /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 12,
    gap: 12,

    // shadow (iOS + Android)
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  imageContainer: {
    width: 64,
    height: 64,
    borderRadius: radius.input,
    overflow: "hidden",
    backgroundColor: colors.divider,
    justifyContent: "center",
    alignItems: "center",
  },

  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },

  info: {
    flex: 1,
  },

  name: {
    fontSize: 16,
    fontWeight: "500",
    color: colors.text,
  },

  price: {
    fontSize: 15,
    fontWeight: "bold",
    color: colors.primary,
    marginTop: 2,
  },

  badges: {
    alignItems: "flex-end",
    gap: 6,
  },
});
