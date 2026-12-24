import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { supabase } from "@/lib/supabase";
import { Feather } from "@expo/vector-icons";
import { Href, router, useFocusEffect } from "expo-router";

import Button from "@/components/ui/Button";
import ProductsCard from "@/components/ui/ProductsCard";
import { colors, radius } from "@/lib/theme";

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  image_url?: string;
  hidden?: boolean;
};

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [search, setSearch] = useState("");

  async function getProducts() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const [productsResult, profileResult] = await Promise.all([
      supabase.from("products").select("*").eq("user_id", user.id),
      supabase
        .from("profiles")
        .select("currency_code")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    if (productsResult.error) {
      console.log("PRODUCT FETCH ERROR:", productsResult.error);
      return;
    }

    if (profileResult.data?.currency_code) {
      setCurrencyCode(profileResult.data.currency_code);
    }

    setProducts(productsResult.data || []);
  }

  // Refresh the list whenever the user returns to this tab
  useFocusEffect(
    useCallback(() => {
      getProducts();
    }, [])
  );

  const shownProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Products</Text>
      <Text style={styles.subtitle}>
        {products.length} {products.length === 1 ? "item" : "items"}
      </Text>

      <View style={styles.searchBox}>
        <Feather name="search" size={18} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search products"
          placeholderTextColor={colors.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={shownProducts}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20, gap: 12 }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="package" size={44} color={colors.textSecondary} />
            <Text style={styles.emptyTitle}>
              {products.length === 0 ? "Add your first product" : "No products found"}
            </Text>
            <Text style={styles.emptyText}>
              {products.length === 0
                ? "Products you add show up on your store link."
                : "Try a different search."}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/product-details/${item.id}` as Href)}
          >
            <ProductsCard
              name={item.name}
              price={item.price}
              stock={item.stock}
              image={item.image_url}
              hidden={item.hidden}
              currencyCode={currencyCode}
            />
          </Pressable>
        )}
      />

      <Button
        title="Add product"
        icon="plus"
        onPress={() => router.push("/add-product")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: colors.background,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.text,
  },

  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: 14,
    gap: 10,
    marginBottom: 12,
  },

  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },

  emptyState: {
    alignItems: "center",
    paddingVertical: 50,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    marginTop: 14,
  },

  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 6,
  },
});
