import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import { LOW_STOCK_LIMIT } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { Feather } from "@expo/vector-icons";
import { Href, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  image_url?: string;
  hidden?: boolean;
  created_at: string;
};

export default function ProductDetailsScreen() {
  // Get the product ID from the URL (e.g. /product-details/abc-123)
  const { id } = useLocalSearchParams<{ id: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch this product from Supabase when the screen opens or returns from edit
  useFocusEffect(
    useCallback(() => {
      async function fetchProduct() {
        const { data, error } = await supabase
          .from("products")
          .select("*")
          .eq("id", id)
          .single();

        if (error) {
          console.log("PRODUCT FETCH ERROR:", error);
          Alert.alert("Error", "Could not load this product.");
          router.back();
          return;
        }

        setProduct(data);
        setLoading(false);
      }

      if (id) {
        fetchProduct();
      }
    }, [id])
  );

  // Format the created_at date as "Added July 30, 2026"
  function formatCreatedDate(dateString: string) {
    const date = new Date(dateString);
    return `Added ${date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    })}`;
  }

  // Share product info using the native Share sheet
  async function shareProduct() {
    if (!product) return;

    try {
      await Share.share({
        message: `Check out my product:\n\n${product.name}\n\nPrice: ₦${product.price.toLocaleString()}\n\nAvailable Stock: ${product.stock}`,
      });
    } catch (error) {
      console.log("SHARE ERROR:", error);
    }
  }

  // Delete product after user confirms
  function confirmDelete() {
    Alert.alert(
      "Delete Product",
      "Are you sure you want to delete this product?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: deleteProduct,
        },
      ]
    );
  }

  async function deleteProduct() {
    const { error } = await supabase.from("products").delete().eq("id", id);

    if (error) {
      console.error("Product deletion failed:", error);
      Alert.alert(
        "Couldn't delete this product",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    router.dismissTo("/(tabs)/products");
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!product) {
    return null;
  }

  // Same stock badge rules as the products list
  let stockLabel = `${product.stock} in stock`;
  let stockTone: "success" | "warning" | "danger" = "success";

  if (product.stock === 0) {
    stockLabel = "Sold out";
    stockTone = "danger";
  } else if (product.stock <= LOW_STOCK_LIMIT) {
    stockLabel = `${product.stock} left`;
    stockTone = "warning";
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header with back button and screen title */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Product details</Text>
      </View>

      {/* Large product image at the top */}
      <View style={styles.imageContainer}>
        {product.image_url ? (
          <Image source={{ uri: product.image_url }} style={styles.image} />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Feather name="image" size={40} color={colors.textSecondary} />
            <Text style={styles.placeholderText}>No image available</Text>
          </View>
        )}
      </View>

      {/* Product information card */}
      <View style={styles.infoCard}>
        <Text style={styles.productName}>{product.name}</Text>

        <Text style={styles.price}>₦{product.price.toLocaleString()}</Text>

        <View style={styles.badgeRow}>
          <StatusBadge label={stockLabel} tone={stockTone} />
          {product.hidden ? <StatusBadge label="Hidden from store" /> : null}
        </View>

        {product.description ? (
          <Text style={styles.description}>{product.description}</Text>
        ) : null}

        <Text style={styles.createdDate}>
          {formatCreatedDate(product.created_at)}
        </Text>
      </View>

      {/* Action buttons — only shown on this screen */}
      <View style={styles.actions}>
        <Button
          title="Edit product"
          icon="edit-2"
          onPress={() => router.push(`/edit-product/${product.id}` as Href)}
        />
        <Button
          title="Share product"
          icon="share-2"
          variant="secondary"
          onPress={shareProduct}
        />
        <Button
          title="Delete product"
          icon="trash-2"
          variant="danger"
          onPress={confirmDelete}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    height: 44,
  },

  backButton: {
    position: "absolute",
    left: 0,
    width: 44,
    height: 44,
    justifyContent: "center",
    zIndex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
  },

  imageContainer: {
    width: "100%",
    height: 260,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.divider,
    marginBottom: 20,
  },

  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },

  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  placeholderText: {
    color: colors.textSecondary,
    fontSize: 15,
  },

  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  productName: {
    fontSize: 24,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 6,
  },

  price: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.primary,
    marginBottom: 12,
  },

  badgeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },

  description: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: 16,
  },

  createdDate: {
    fontSize: 14,
    color: colors.textSecondary,
  },

  actions: {
    gap: 12,
  },
});
