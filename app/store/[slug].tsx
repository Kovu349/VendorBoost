import Button from "@/components/ui/Button";
import ImageCarousel from "@/components/ui/ImageCarousel";
import StatusBadge from "@/components/ui/StatusBadge";
import TextField from "@/components/ui/TextField";
import { LOW_STOCK_LIMIT, STORE_BASE_URL } from "@/lib/config";
import { formatPrice } from "@/lib/countries";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { callLink, ContactPreference, openContact } from "@/lib/whatsapp";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/lib/AuthProvider";
import { useEffect, useRef, useState } from "react";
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
  TextInput,
  View,
} from "react-native";

type VendorProfile = {
  business_name: string;
  category: string;
  phone?: string;
  logo_url?: string;
  currency_code?: string;
  contact_preference?: ContactPreference;
  user_id: string;
};

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  image_url?: string;
  image_urls?: string[];
};

type ProductQuantityInputProps = {
  productName: string;
  quantity: number;
  maxQuantity: number;
  onQuantityChange: (quantity: number) => void;
};

function ProductQuantityInput({
  productName,
  quantity,
  maxQuantity,
  onQuantityChange,
}: ProductQuantityInputProps) {
  const [quantityDraft, setQuantityDraft] = useState<string | null>(null);
  const quantityText =
    quantityDraft ?? (quantity > 0 ? String(quantity) : "");

  function commitQuantity() {
    const enteredQuantity = Number(quantityText);
    const nextQuantity = Number.isFinite(enteredQuantity)
      ? Math.min(Math.max(0, Math.floor(enteredQuantity)), maxQuantity)
      : 0;

    setQuantityDraft(null);
    onQuantityChange(nextQuantity);
  }

  return (
    <TextInput
      accessibilityLabel={`${productName} quantity`}
      style={styles.qtyInput}
      value={quantityText}
      keyboardType="number-pad"
      returnKeyType="done"
      selectTextOnFocus
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, "");
        setQuantityDraft(digits);
        if (digits) {
          onQuantityChange(Number(digits));
        }
      }}
      onBlur={commitQuantity}
      onSubmitEditing={commitQuantity}
    />
  );
}

export async function metadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name, logo_url")
    .eq("slug", slug)
    .maybeSingle();

  return {
    title: profile?.business_name
      ? `${profile.business_name} on VendorBoost`
      : "VendorBoost Store",
    description: profile?.business_name
      ? `Shop at ${profile.business_name} on VendorBoost`
      : "Discover great products on VendorBoost",
    openGraph: {
      title: profile?.business_name || "VendorBoost Store",
      description: profile?.business_name
        ? `Shop at ${profile.business_name} on VendorBoost`
        : "Discover great products on VendorBoost",
      type: "website",
      images: profile?.logo_url ? [{ url: profile.logo_url }] : [],
    },
  };
}

export default function StorefrontScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session } = useAuth();

  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);

  // True when the logged-in vendor is viewing their own store (preview mode).
  // In preview mode all cart actions are disabled so they can't order from themselves.
  const isVendorPreview = !!vendor && !!session?.user && session.user.id === vendor.user_id;

  // ---- Cart ----
  // The cart is an object: { productId: quantity }
  // Example: { "abc-123": 2, "def-456": 1 }
  const [cart, setCart] = useState<Record<string, number>>({});
  const cartRef = useRef(cart);

  // ---- Checkout state ----
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);

  useEffect(() => {
    if (!slug) return;

    let active = true;
    let latestProductRequest = 0;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function loadProducts(userId: string) {
      const requestId = ++latestProductRequest;
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, stock, description, image_url, image_urls")
        .eq("user_id", userId)
        .eq("hidden", false)
        .order("created_at", { ascending: false });

      if (!active || requestId !== latestProductRequest) return;

      if (error) {
        console.error("STOREFRONT PRODUCTS LOAD ERROR:", error);
      } else {
        const latestProducts = data ?? [];
        setProducts(latestProducts);

        const productsById = new Map(
          latestProducts.map((product) => [product.id, product])
        );
        const currentCart = cartRef.current;
        const updatedCart: Record<string, number> = {};

        Object.entries(currentCart).forEach(([productId, quantity]) => {
          const product = productsById.get(productId);
          if (product && product.stock > 0) {
            updatedCart[productId] = Math.min(quantity, product.stock);
          }
        });

        const cartChanged =
          Object.keys(currentCart).length !== Object.keys(updatedCart).length ||
          Object.entries(updatedCart).some(
            ([productId, quantity]) => currentCart[productId] !== quantity
          );
        if (cartChanged) {
          cartRef.current = updatedCart;
          setCart(updatedCart);
          if (Object.keys(updatedCart).length === 0) {
            setCheckoutOpen(false);
          }
        }
      }

      setLoading(false);
    }

    async function loadStorefront() {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("business_name, category, phone, logo_url, currency_code, contact_preference, user_id")
        .eq("slug", slug)
        .single();

      if (!active) return;

      if (profileError || !profile) {
        console.error("STOREFRONT LOAD ERROR:", profileError);
        setVendor(null);
        setProducts([]);
        setLoadedSlug(slug);
        setLoading(false);
        return;
      }

      setVendor(profile);
      setProducts([]);

      channel = supabase
        .channel(`store-${profile.user_id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "products",
            filter: `user_id=eq.${profile.user_id}`,
          },
          () => {
            void loadProducts(profile.user_id);
          }
        )
        .subscribe((status, error) => {
          if (status === "SUBSCRIBED") {
            void loadProducts(profile.user_id);
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("STOREFRONT REALTIME SUBSCRIPTION ERROR:", error);
          }
        });

      await loadProducts(profile.user_id);
      if (active) {
        setLoadedSlug(slug);
        setLoading(false);
      }
    }

    void loadStorefront();

    return () => {
      active = false;
      if (channel) {
        void supabase.removeChannel(channel).catch((error) => {
          console.error("STOREFRONT REALTIME CLEANUP ERROR:", error);
        });
      }
    };
  }, [slug]);

  // ---- Cart helpers ----
  function setProductQuantity(product: Product, quantity: number) {
    const nextQuantity = Math.min(
      product.stock,
      Math.max(0, Math.floor(quantity))
    );

    setCart((prevCart) => {
      const updated = { ...prevCart };
      if (nextQuantity === 0) {
        delete updated[product.id];
      } else {
        updated[product.id] = nextQuantity;
      }

      cartRef.current = updated;
      if (Object.keys(updated).length === 0) {
        setCheckoutOpen(false);
      }
      return updated;
    });
  }

  function addToCart(product: Product) {
    if (isVendorPreview) return;
    if (cartRef.current[product.id]) return;
    setProductQuantity(product, 1);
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
  // Uses the vendor's preferred channel (WhatsApp, SMS, or Call).
  // When preference is 'call', the Message button falls back to SMS so both Message & Call work.
  function messageVendor(message = "") {
    if (!vendor?.phone) return;
    const channel: ContactPreference =
      vendor.contact_preference === "sms" || vendor.contact_preference === "call"
        ? "sms"
        : "whatsapp";
    const storeLink = slug ? `${STORE_BASE_URL}/store/${slug}` : "";
    openContact(vendor.phone, channel, message, undefined, storeLink);
  }

  function callVendor() {
    if (!vendor?.phone) return;
    Linking.openURL(callLink(vendor.phone));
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
      const orderId = randomUUID();
      const items = cartProducts.map((product) => ({
        product_id: product.id,
        quantity: cart[product.id],
      }));
      const { error } = await supabase.rpc("place_storefront_order", {
        p_order_id: orderId,
        p_vendor_id: vendor.user_id,
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_notes: notes.trim(),
        p_items: items,
      });

      if (error) throw error;

      cartRef.current = {};
      setCart({});
      setOrderPlaced(true);
    } catch (err) {
      console.error("Order placement failed:", err);
      const errorCode =
        typeof err === "object" && err !== null && "code" in err
          ? err.code
          : null;
      Alert.alert(
        "Couldn't place your order",
        errorCode === "P0001"
          ? "Stock changed while you were checking out. Refresh the store and try again."
          : getUserFriendlyErrorMessage(err, "Please check your connection and try again.")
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
  if (loading || loadedSlug !== slug) {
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
    <View style={{ flex: 1, position: "relative" }}>
      {isVendorPreview ? (
        <Pressable style={styles.previewBackButton} onPress={() => router.back()}>
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </Pressable>
      ) : null}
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

        {/* Store preview banner — shown when the vendor views their own store */}
        {isVendorPreview ? (
          <View style={styles.previewBanner}>
            <Feather name="eye" size={16} color={colors.textSecondary} />
            <Text style={styles.previewBannerText}>
              Store preview — you&apos;re viewing your own store. Ordering is disabled.
            </Text>
          </View>
        ) : null}

        {/* Contact button (only if the vendor added a phone number).
         * Shows the vendor's preferred contact method: WhatsApp, SMS, Call, Messenger, Telegram, Email. */}
        {vendor.phone ? (
          <View style={styles.contactRow}>
            {vendor.contact_preference === "sms" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Send SMS"
                  icon="message-circle"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            ) : vendor.contact_preference === "call" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Call"
                  icon="phone"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={callVendor}
                />
              </View>
            ) : vendor.contact_preference === "messenger" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Message on Messenger"
                  icon="send"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            ) : vendor.contact_preference === "telegram" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Message on Telegram"
                  icon="mail"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            ) : vendor.contact_preference === "twitter" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Tweet"
                  icon="twitter"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            ) : vendor.contact_preference === "email" ? (
              <View style={{ flex: 1 }}>
                <Button
                  title="Email"
                  icon="mail"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <Button
                  title="Message on WhatsApp"
                  icon="message-circle"
                  variant="secondary"
                  disabled={isVendorPreview}
                  onPress={() => messageVendor()}
                />
              </View>
            )}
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
              const productImages =
                product.image_urls && product.image_urls.length > 0
                  ? product.image_urls
                  : product.image_url
                    ? [product.image_url]
                    : [];

              return (
                <View key={product.id} style={styles.productCard}>
                  {/* Product image carousel (cover first, auto-scrolls & swipeable) */}
                  <ImageCarousel
                    images={productImages}
                    height={110}
                    dimmed={soldOut}
                  />

                  {/* Product info */}
                  <View style={styles.productInfo}>
                    <Text
                      style={[styles.productName, soldOut && styles.grayText]}
                      numberOfLines={1}
                    >
                      {product.name}
                    </Text>

                    <Text style={[styles.productPrice, soldOut && styles.grayText]}>
                      {formatPrice(product.price, vendor.currency_code)}
                    </Text>

                    <View style={styles.stockBadgeContainer}>
                      <StatusBadge
                        label={
                          soldOut
                            ? "Sold out"
                            : lowStock
                              ? "Low stock"
                              : `${product.stock} in stock`
                        }
                        tone={
                          soldOut ? "danger" : lowStock ? "warning" : "success"
                        }
                      />
                    </View>

                    <View style={{ marginTop: 10 }}>
                      {soldOut ? (
                        vendor.phone ? (
                          <Button
                            title="Message seller"
                            variant="secondary"
                            disabled={isVendorPreview}
                            onPress={() =>
                              messageVendor(
                                `Hi, is ${product.name} coming back in stock?`
                              )
                            }
                          />
                        ) : null
                      ) : inCart > 0 ? (
                        <View style={{ flex: 1 }}>
                          <Button
                            title={cart[product.id] === 1 ? "Remove" : "− One"}
                            variant="secondary"
                            disabled={isVendorPreview}
                            onPress={() => {
                              const nextQty = cart[product.id] - 1;
                              if (nextQty <= 0) {
                                setProductQuantity(product, 0);
                              } else {
                                setProductQuantity(product, nextQty);
                              }
                            }}
                          />
                        </View>
                      ) : (
                        <Button
                          title="Add"
                          variant="secondary"
                          disabled={isVendorPreview}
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
            <Text style={styles.cartTotal}>
              {formatPrice(cartTotal, vendor.currency_code)}
            </Text>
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

                {cartProducts.map((product) => (
                  <View key={product.id} style={styles.cartRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cartItemName}>{product.name}</Text>
                      <Text style={styles.cartItemPrice}>
                        {formatPrice(
                          product.price * cart[product.id],
                          vendor.currency_code
                        )}
                      </Text>
                    </View>

                    <View style={styles.quantityField}>
                      <Text style={styles.quantityLabel}>Quantity</Text>
                      <ProductQuantityInput
                        productName={product.name}
                        quantity={cart[product.id]}
                        maxQuantity={product.stock}
                        onQuantityChange={(quantity) =>
                          setProductQuantity(product, quantity)
                        }
                      />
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
                  Total: {formatPrice(cartTotal, vendor.currency_code)}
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

  // Store preview banner (vendor viewing their own store)
  previewBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF3CD",
    borderRadius: radius.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  previewBackButton: {
    position: "absolute",
    top: Platform.OS === "web" ? 40 : 50,
    left: 12,
    zIndex: 100,
    elevation: 10,
  },
  previewBannerText: {
    fontSize: 13,
    color: "#856404",
    flex: 1,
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

  stockBadgeContainer: {
    marginBottom: 6,
  },

  grayText: {
    color: colors.textSecondary,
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

  qtyInput: {
    width: 80,
    height: 38,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 8,
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },

  quantityField: {
    alignItems: "center",
    marginLeft: 12,
  },

  quantityLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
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
