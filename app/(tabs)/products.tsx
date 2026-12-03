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
import Chip from "@/components/ui/Chip";
import ProductsCard from "@/components/ui/ProductsCard";
import { LOW_STOCK_LIMIT } from "@/lib/config";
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

type Filter = "all" | "low" | "soldout";

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  async function getProducts() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("user_id", user.id);

    if (error) {
      console.log("PRODUCT FETCH ERROR:", error);
      return;
    }

    setProducts(data || []);
  }

  // Refresh the list whenever the user returns to this tab
  useFocusEffect(
    useCallback(() => {
      getProducts();
    }, [])
  );

  // Keep only the products that match the search text AND the selected chip
  const shownProducts = products.filter((product) => {
    const matchesSearch = product.name
      .toLowerCase()
      .includes(search.toLowerCase());

    if (filter === "low") {
      return matchesSearch && product.stock > 0 && product.stock <= LOW_STOCK_LIMIT;
    }
    if (filter === "soldout") {
      return matchesSearch && product.stock === 0;
    }
    return matchesSearch;
  });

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

      <View style={styles.chipRow}>
        <Chip label="All" selected={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label="Low stock" selected={filter === "low"} onPress={() => setFilter("low")} />
        <Chip label="Sold out" selected={filter === "soldout"} onPress={() => setFilter("soldout")} />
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
                : "Try a different search or filter."}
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
    paddingTop: 60,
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

  chipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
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
