import Button from "@/components/ui/Button";
import StatusBadge from "@/components/ui/StatusBadge";
import TextField from "@/components/ui/TextField";
import { LOW_STOCK_LIMIT } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { whatsappLink } from "@/lib/whatsapp";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type VendorProfile = {
  business_name: string;
  category: string;
  phone?: string;
  logo_url?: string;
  user_id: string;
};

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  image_url?: string;
};

export default function StorefrontScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();

  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // ---- Cart ----
  // The cart is an object: { productId: quantity }
  // Example: { "abc-123": 2, "def-456": 1 }
  const [cart, setCart] = useState<Record<string, number>>({});

  // ---- Checkout state ----
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  useEffect(() => {
    if (!slug) return;

    async function loadStorefront() {
      // 1. Find the vendor by slug (fetching their user id too, so we
      //    don't need a second query)
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("business_name, category, phone, logo_url, user_id")
        .eq("slug", slug)
        .single();

      if (profileError || !profile) {
        console.log("STOREFRONT LOAD ERROR:", profileError);
        setLoading(false);
        return;
      }

      setVendor(profile);

      // 2. Load the vendor's products (skip the ones they chose to hide)
      const { data: productsData } = await supabase
        .from("products")
        .select("id, name, price, stock, description, image_url")
        .eq("user_id", profile.user_id)
        .eq("hidden", false)
        .order("created_at", { ascending: false });

      if (productsData) {
        setProducts(productsData);
      }

      setLoading(false);
    }

    loadStorefront();
  }, [slug]);

  // ---- Cart helpers ----
  // Add one more of this product (but never more than what's in stock)
  function addToCart(product: Product) {
    const current = cart[product.id] || 0;
    if (current >= product.stock) return;

    setCart({ ...cart, [product.id]: current + 1 });
  }

  // change is +1 or -1. When the quantity reaches 0 the product leaves the cart.
  function changeQuantity(product: Product, change: number) {
    const newQuantity = (cart[product.id] || 0) + change;

    if (newQuantity > product.stock) return;

    const updated = { ...cart };
    if (newQuantity <= 0) {
      delete updated[product.id];
    } else {
      updated[product.id] = newQuantity;
    }

    setCart(updated);

    // Cart is empty now, so there's nothing left to check out
    if (Object.keys(updated).length === 0) {
      setCheckoutOpen(false);
    }
  }

  // Only the products that are in the cart
  const cartProducts = products.filter((product) => cart[product.id]);

  let itemCount = 0;
  let cartTotal = 0;
  cartProducts.forEach((product) => {
    itemCount += cart[product.id];
    cartTotal += cart[product.id] * product.price;
  });

  // Sold out products go to the bottom of the list
  // ([...products] makes a copy so the original list isn't changed)
  const sortedProducts = [...products].sort(
    (a, b) => Number(a.stock === 0) - Number(b.stock === 0)
  );

  // ---- Contact the vendor ----
  function chatOnWhatsApp(message = "") {
    if (!vendor?.phone) return;
    Linking.openURL(whatsappLink(vendor.phone, message));
  }

  function callVendor() {
    if (!vendor?.phone) return;
    Linking.openURL(`tel:${vendor.phone}`);
  }

  // ---- Orders ----
  function openCheckout() {
    setOrderPlaced(false);
    setCheckoutOpen(true);
  }

  function closeCheckout() {
    // Don't close while an order is being sent
    if (placing) return;
    setCheckoutOpen(false);
  }

  async function placeOrder() {
    if (!vendor || cartProducts.length === 0) return;

    // Simple checks before we talk to the server
    if (!customerName.trim() || !customerPhone.trim()) {
      Alert.alert("Missing info", "Please enter your name and phone number.");
      return;
    }

    setPlacing(true);

    try {
      // We make the order's ID on the phone (a random UUID) so we can
      // link the order_items to it right away — no extra round trip.
      const orderId = randomUUID();

      // 1. Create the order. It belongs to the VENDOR (user_id).
      const { error: orderError } = await supabase.from("orders").insert({
        id: orderId,
        user_id: vendor.user_id,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        notes: notes.trim(),
        total: cartTotal,
        status: "Pending",
      });

      if (orderError) throw orderError;

      // 2. Add every product in the cart to the order (the "line items").
      //    .map() turns each cart product into one row for the database.
      const items = cartProducts.map((product) => ({
        order_id: orderId,
        product_id: product.id,
        quantity: cart[product.id],
        price_at_sale: product.price,
      }));

      const { error: itemError } = await supabase
        .from("order_items")
        .insert(items);

      if (itemError) throw itemError;

      // 3. Success! Empty the cart and show the thank-you screen.
      setCart({});
      setOrderPlaced(true);
    } catch (err) {
      console.error("Order placement failed:", err);
      Alert.alert(
        "Couldn't place your order",
        getUserFriendlyErrorMessage(
          err,
          "Please check your connection and try again."
        )
      );
    }

    setPlacing(false);
  }

  // Makes a one-of-a-kind ID (a random "UUID") right on the phone.
  function randomUUID() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  // Loading state
  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Vendor not found
  if (!vendor) {
    return (
      <View style={styles.centerContainer}>
        <Feather name="alert-circle" size={48} color={colors.textSecondary} />
        <Text style={styles.notFoundTitle}>Store not found</Text>
        <Text style={styles.notFoundText}>
          This store does not exist or is no longer available.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          itemCount > 0 && { paddingBottom: 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Vendor branding header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            {vendor.logo_url ? (
              <Image source={{ uri: vendor.logo_url }} style={styles.logo} />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Feather name="shopping-bag" size={30} color={colors.textSecondary} />
              </View>
            )}
          </View>

          <Text style={styles.businessName}>{vendor.business_name}</Text>

          {vendor.category ? (
            <Text style={styles.category}>{vendor.category}</Text>
          ) : null}
        </View>

        {/* Contact buttons (only if the vendor added a phone number) */}
        {vendor.phone ? (
          <View style={styles.contactRow}>
            <View style={{ flex: 1 }}>
              <Button
                title="Chat on WhatsApp"
                icon="message-circle"
                variant="secondary"
                onPress={() => chatOnWhatsApp()}
              />
            </View>
            <View style={{ width: 100 }}>
              <Button
                title="Call"
                icon="phone"
                variant="secondary"
                onPress={callVendor}
              />
            </View>
          </View>
        ) : null}

        {/* Products section */}
        <Text style={styles.sectionTitle}>Products</Text>

        {products.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="package" size={40} color={colors.textSecondary} />
            <Text style={styles.emptyText}>No products available yet.</Text>
          </View>
        ) : (
          <View style={styles.productsGrid}>
            {sortedProducts.map((product) => {
              const soldOut = product.stock === 0;
              const lowStock = !soldOut && product.stock <= LOW_STOCK_LIMIT;
              const inCart = cart[product.id] || 0;

              return (
                <View key={product.id} style={styles.productCard}>
                  {/* Product image */}
                  <View style={styles.productImageContainer}>
                    {product.image_url ? (
                      <Image
                        source={{ uri: product.image_url }}
                        style={[styles.productImage, soldOut && styles.dimmed]}
                      />
                    ) : (
                      <Feather name="image" size={28} color={colors.inputBorder} />
                    )}
                  </View>

                  {/* Product info */}
                  <View style={styles.productInfo}>
                    <Text
                      style={[styles.productName, soldOut && styles.grayText]}
                      numberOfLines={1}
                    >
                      {product.name}
                    </Text>

                    <Text style={[styles.productPrice, soldOut && styles.grayText]}>
                      ₦{product.price.toLocaleString()}
                    </Text>

                    {soldOut ? <StatusBadge label="Sold out" /> : null}

                    {lowStock ? (
                      <Text style={styles.lowStockText}>
                        Only {product.stock} left
                      </Text>
                    ) : null}

                    <View style={{ marginTop: 10 }}>
                      {soldOut ? (
                        <Button
                          title="Ask on WhatsApp"
                          variant="secondary"
                          onPress={() =>
                            chatOnWhatsApp(
                              `Hi, is ${product.name} coming back in stock?`
                            )
                          }
                        />
                      ) : (
                        <Button
                          title={inCart > 0 ? `Added (${inCart})` : "Add"}
                          variant={inCart > 0 ? "primary" : "secondary"}
                          onPress={() => addToCart(product)}
                        />
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Feather name="shopping-bag" size={14} color={colors.textSecondary} />
          <Text style={styles.footerText}>Powered by VendorBoost</Text>
        </View>
      </ScrollView>

      {/* Cart bar: appears when something is in the cart */}
      {itemCount > 0 ? (
        <View style={styles.cartBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cartCount}>
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </Text>
            <Text style={styles.cartTotal}>₦{cartTotal.toLocaleString()}</Text>
          </View>
          <View style={{ width: 170 }}>
            <Button title="Review order" onPress={openCheckout} />
          </View>
        </View>
      ) : null}

      {/* Checkout popup */}
      <Modal
        visible={checkoutOpen}
        transparent
        animationType="slide"
        onRequestClose={closeCheckout}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {orderPlaced ? (
              // ---- Success screen ----
              <View style={styles.successBox}>
                <Feather name="check-circle" size={56} color={colors.primary} />
                <Text style={styles.successTitle}>Order received!</Text>
                <Text style={styles.successText}>
                  Thank you, {customerName.trim() || "friend"}! The store owner
                  will contact you soon on {customerPhone.trim()}.
                </Text>
                <View style={{ width: 200, marginTop: 24 }}>
                  <Button title="Done" onPress={closeCheckout} />
                </View>
              </View>
            ) : (
              // ---- Order form ----
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={styles.modalTitle}>Your order</Text>

                {/* Items in the cart, with + and - buttons */}
                {cartProducts.map((product) => (
                  <View key={product.id} style={styles.cartRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cartItemName}>{product.name}</Text>
                      <Text style={styles.cartItemPrice}>
                        ₦{(product.price * cart[product.id]).toLocaleString()}
                      </Text>
                    </View>

                    <View style={styles.qtyRow}>
                      <Pressable
                        style={styles.qtyButton}
                        onPress={() => changeQuantity(product, -1)}
                      >
                        <Feather name="minus" size={18} color={colors.primary} />
                      </Pressable>
                      <Text style={styles.qtyNumber}>{cart[product.id]}</Text>
                      <Pressable
                        style={styles.qtyButton}
                        onPress={() => changeQuantity(product, 1)}
                      >
                        <Feather name="plus" size={18} color={colors.primary} />
                      </Pressable>
                    </View>
                  </View>
                ))}

                <View style={{ marginTop: 18 }}>
                  <TextField
                    label="Your name"
                    placeholder="Full name"
                    value={customerName}
                    onChangeText={setCustomerName}
                  />

                  <TextField
                    label="Phone number"
                    placeholder="e.g. 08012345678"
                    keyboardType="phone-pad"
                    value={customerPhone}
                    onChangeText={setCustomerPhone}
                  />

                  <TextField
                    label="Note (optional)"
                    placeholder="Anything the seller should know?"
                    multiline
                    value={notes}
                    onChangeText={setNotes}
                  />
                </View>

                <Text style={styles.totalText}>
                  Total: ₦{cartTotal.toLocaleString()}
                </Text>

                <Button
                  title="Place order"
                  loading={placing}
                  onPress={placeOrder}
                />

                <Pressable
                  style={styles.cancelButton}
                  onPress={closeCheckout}
                  disabled={placing}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    paddingTop: Platform.OS === "web" ? 40 : 60,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },

  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
    padding: 24,
  },

  notFoundTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
    marginTop: 16,
  },

  notFoundText: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: "center",
  },

  // Header / branding
  header: {
    alignItems: "center",
    marginBottom: 20,
  },

  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: "hidden",
    marginBottom: 12,
  },

  logo: {
    width: "100%",
    height: "100%",
  },

  logoPlaceholder: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.divider,
    justifyContent: "center",
    alignItems: "center",
  },

  businessName: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.text,
    textAlign: "center",
  },

  category: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: "center",
  },

  contactRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 24,
  },

  // Section heading
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 14,
  },

  // Products: two columns
  productsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },

  productCard: {
    width: "48%",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  productImageContainer: {
    width: "100%",
    height: 110,
    backgroundColor: colors.divider,
    justifyContent: "center",
    alignItems: "center",
  },

  productImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },

  dimmed: {
    opacity: 0.4,
  },

  productInfo: {
    padding: 12,
  },

  productName: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },

  productPrice: {
    fontSize: 15,
    fontWeight: "bold",
    color: colors.primary,
    marginTop: 2,
    marginBottom: 4,
  },

  grayText: {
    color: colors.textSecondary,
  },

  lowStockText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.warningText,
  },

  // Empty state
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
  },

  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 12,
  },

  // Footer
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 40,
    gap: 6,
  },

  footerText: {
    fontSize: 13,
    color: colors.textSecondary,
  },

  // ---- Cart bar at the bottom ----
  cartBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },

  cartCount: {
    fontSize: 13,
    color: colors.textSecondary,
  },

  cartTotal: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.text,
  },

  // ---- Checkout popup ----
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },

  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    maxHeight: "90%",
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 12,
  },

  cartRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },

  cartItemName: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },

  cartItemPrice: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: "bold",
    marginTop: 2,
  },

  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  qtyButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },

  qtyNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.text,
  },

  totalText: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 12,
  },

  cancelButton: {
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 4,
  },

  cancelButtonText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: "500",
  },

  // ---- Success screen inside the popup ----
  successBox: {
    alignItems: "center",
    paddingVertical: 24,
  },

  successTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
    marginTop: 16,
  },

  successText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 22,
  },
});
