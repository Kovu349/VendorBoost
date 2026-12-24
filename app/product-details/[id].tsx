import Button from "@/components/ui/Button";
import ImageCarousel from "@/components/ui/ImageCarousel";
import StatusBadge from "@/components/ui/StatusBadge";
import { LOW_STOCK_LIMIT, STORE_BASE_URL } from "@/lib/config";
import { formatPrice } from "@/lib/countries";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import { Href, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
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
  image_urls?: string[];
  hidden?: boolean;
  created_at: string;
};

export default function ProductDetailsScreen() {
  // Get the product ID from the URL (e.g. /product-details/abc-123)
  const { id } = useLocalSearchParams<{ id: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [loading, setLoading] = useState(true);

  // Fetch this product from Supabase when the screen opens or returns from edit
  useFocusEffect(
    useCallback(() => {
      async function fetchProduct() {
        const [productResult, userResult] = await Promise.all([
          supabase.from("products").select("*").eq("id", id).single(),
          supabase.auth.getUser(),
        ]);

        const { data, error } = productResult;
        if (error) {
          console.log("PRODUCT FETCH ERROR:", error);
          Alert.alert("Error", "Could not load this product.");
          router.back();
          return;
        }

        if (userResult.data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("currency_code")
            .eq("user_id", userResult.data.user.id)
            .maybeSingle();
          if (profile?.currency_code) {
            setCurrencyCode(profile.currency_code);
          }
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

    // Look up the vendor's store slug so WhatsApp/iMessage can generate a
    // rich link preview from the store page (which has OG tags).
    let storePageUrl = STORE_BASE_URL;
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("slug")
        .eq("user_id", (product as any).user_id)
        .maybeSingle();
      if (profile?.slug) {
        storePageUrl = `${STORE_BASE_URL}/store/${profile.slug}`;
      }
    } catch {
      // Ignore errors — fall back to base URL
    }

    try {
      await Share.share({
        message: `Check out my product:\n\n${product.name}\n\nPrice: ${formatPrice(product.price, currencyCode)}\n\nAvailable Stock: ${product.stock}\n\n${storePageUrl}`,
        url: storePageUrl,
      });
    } catch (error) {
      console.log("SHARE ERROR:", error);
    }
  }

  // Archive or restore a product. Archiving only hides it, so past orders
  // keep the product they refer to (no order history is deleted).
  async function setHidden(hidden: boolean) {
    const { error } = await supabase
      .from("products")
      .update({ hidden })
      .eq("id", id);

    if (error) {
      Alert.alert("Couldn't update this product", error.message);
      return;
    }

    setProduct((current) => (current ? { ...current, hidden } : current));
  }

  function confirmArchive() {
    Alert.alert(
      "Archive product",
      "This hides the product from your store but keeps its order history. You can show it again anytime.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => setHidden(true),
        },
      ]
    );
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

      {/* Product images (cover first, auto-scrolls & swipeable) */}
      <View style={styles.imageContainer}>
        <ImageCarousel
          images={
            product.image_urls && product.image_urls.length > 0
              ? product.image_urls
              : product.image_url
                ? [product.image_url]
                : []
          }
          height={260}
          emptyIconSize={40}
        />
      </View>

      {/* Product information card */}
      <View style={styles.infoCard}>
        <Text style={styles.productName}>{product.name}</Text>

        <Text style={styles.price}>
          {formatPrice(product.price, currencyCode)}
        </Text>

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
        {product.hidden ? (
          <Button
            title="Show in store"
            icon="eye"
            variant="secondary"
            onPress={() => setHidden(false)}
          />
        ) : (
          <Button
            title="Archive product"
            icon="archive"
            variant="danger"
            onPress={confirmArchive}
          />
        )}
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
