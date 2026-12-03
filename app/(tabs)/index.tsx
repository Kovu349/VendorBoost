import Button from "@/components/ui/Button";
import { useAuth } from "@/lib/AuthProvider";
import { LOW_STOCK_LIMIT, STORE_BASE_URL } from "@/lib/config";
import { getCurrencySymbol } from "@/lib/countries";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { ContactPreference } from "@/lib/whatsapp";
import { Feather, FontAwesome6 } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { Href, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Image,
    Linking,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// The apps shown in the "Share your store" sheet.
// These use the real brand logos (from the FontAwesome brand icons) in each
// brand's own color. "solid" icons are normal icons, "brand" are company logos.
const SHARE_OPTIONS = [
  { key: "whatsapp", label: "WhatsApp", icon: "whatsapp", brand: true, color: "#25D366" },
  { key: "facebook", label: "Facebook", icon: "facebook", brand: true, color: "#1877F2" },
  { key: "instagram", label: "Instagram", icon: "instagram", brand: true, color: "#E1306C" },
  { key: "messenger", label: "Messenger", icon: "facebook-messenger", brand: true, color: "#0084FF" },
  { key: "telegram", label: "Telegram", icon: "telegram", brand: true, color: "#26A5E4" },
  { key: "twitter", label: "X", icon: "x-twitter", brand: true, color: "#000000" },
  { key: "sms", label: "Messages", icon: "comment-sms", brand: false, color: "#34C759" },
];

type Product = {
  id: string;
  name: string;
  stock: number;
};

type Order = {
  status: string;
  total: number;
  created_at: string;
};

// "Good morning", "Good afternoon" or "Good evening"
function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function compactNumber(value: number, maxFractionDigits = 1) {
  const absoluteValue = Math.abs(value);
  if (absoluteValue < 1000) return value.toLocaleString();

  const units = ["k", "m", "b", "t"];
  let unitIndex = Math.min(
    Math.floor(Math.log10(absoluteValue) / 3) - 1,
    units.length - 1
  );
  const precision = 10 ** maxFractionDigits;
  let rounded =
    Math.round(
      (absoluteValue / 1000 ** (unitIndex + 1)) * precision
    ) / precision;

  if (rounded >= 1000 && unitIndex < units.length - 1) {
    unitIndex += 1;
    rounded =
      Math.round(
        (absoluteValue / 1000 ** (unitIndex + 1)) * precision
      ) / precision;
  }

  const formatted = rounded
    .toFixed(maxFractionDigits)
    .replace(/\.?0+$/, "");
  return `${value < 0 ? "-" : ""}${formatted}${units[unitIndex]}`;
}

function shortMoney(amount: number, currencyCode = "NGN") {
  return `${getCurrencySymbol(currencyCode)}${compactNumber(amount, 2)}`;
}

export default function HomeScreen() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;
  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [contactPreference, setContactPreference] =
    useState<ContactPreference>("whatsapp");
  const [productCount, setProductCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [ordersThisWeek, setOrdersThisWeek] = useState(0);
  const [confirmedSales, setConfirmedSales] = useState(0);
  const [lowProduct, setLowProduct] = useState<Product | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);
  const [shareVisible, setShareVisible] = useState(false);
  // "loading" until we know the store link, "failed" if it couldn't be loaded
  const [storeStatus, setStoreStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [slideAnim] = useState(() => new Animated.Value(SCREEN_HEIGHT));

  async function loadDashboard(userId: string, isCurrent: () => boolean) {
    const [profileResult, productResult, orderResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("business_name, slug, currency_code, contact_preference")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("products")
        .select("id, name, stock")
        .eq("user_id", userId),
      supabase
        .from("orders")
        .select("status, total, created_at")
        .eq("user_id", userId),
    ]);

    if (!isCurrent()) return;

    // 1. Store name + store link + preferences.
    //    This comes FIRST on purpose: the share card must still appear even
    //    if the products or orders fail to load.
    if (profileResult.error) {
      console.error("HOME PROFILE LOAD ERROR:", profileResult.error);
      setStoreStatus((current) => (current === "ready" ? current : "failed"));
      return;
    }

    const profile = profileResult.data;
    if (profile) {
      setBusinessName(profile.business_name);
      setSlug(profile.slug);
      if (profile.currency_code) setCurrencyCode(profile.currency_code);
      if (profile.contact_preference) {
        setContactPreference(profile.contact_preference as ContactPreference);
      }
      setStoreStatus("ready");

      // Remember it on the phone, so next time the card shows up instantly
      AsyncStorage.setItem(
        `vb-home-store-${userId}`,
        JSON.stringify({
          business_name: profile.business_name,
          slug: profile.slug,
          currency_code: profile.currency_code,
          contact_preference: profile.contact_preference,
        })
      ).catch(() => {});
    } else {
      setStoreStatus((current) => (current === "ready" ? current : "failed"));
    }

    if (productResult.error) {
      console.error("HOME PRODUCTS LOAD ERROR:", productResult.error);
      return;
    }
    if (orderResult.error) {
      console.error("HOME ORDERS LOAD ERROR:", orderResult.error);
      return;
    }

    // 2. Products
    const products = (productResult.data || []) as Product[];
    setProductCount(products.length);

    // Find the product with the fewest items left.
    // [...products] makes a copy, so sorting doesn't change the original list.
    const fewestLeft = [...products].sort((a, b) => a.stock - b.stock)[0];
    setLowProduct(
      fewestLeft && fewestLeft.stock <= LOW_STOCK_LIMIT ? fewestLeft : null
    );

    // 3. Orders
    const orders = (orderResult.data || []) as Order[];
    setPendingCount(orders.filter((o) => o.status === "Pending").length);

    // Only orders from the last 7 days
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = orders.filter(
      (o) => new Date(o.created_at).getTime() > weekAgo
    );
    setOrdersThisWeek(thisWeek.length);

    // Sales = orders you've confirmed (not pending ones)
    let sales = 0;
    thisWeek.forEach((o) => {
      if (o.status !== "Pending") sales += Number(o.total);
    });
    setConfirmedSales(sales);
  }

  // Reload when the tab opens and reconcile again once Realtime is connected.
  useFocusEffect(
    useCallback(() => {
      if (authLoading || !userId) return;

      let active = true;
      let refreshId = 0;
      let channel: ReturnType<typeof supabase.channel> | null = null;

      const refresh = () => {
        if (!active) return;
        const currentId = ++refreshId;
        void loadDashboard(
          userId,
          () => active && currentId === refreshId
        );
      }

      channel = supabase
        .channel(`home-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "orders",
            filter: `user_id=eq.${userId}`,
          },
          refresh
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "products",
            filter: `user_id=eq.${userId}`,
          },
          refresh
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            refresh();
          }
        });

      refresh();

      return () => {
        active = false;
        if (channel) {
          void supabase.removeChannel(channel).catch((error) => {
            console.error("HOME REALTIME CLEANUP ERROR:", error);
          });
        }
      };
    }, [authLoading, userId])
  );

  // Ensure dashboard data loads on mount so the "Your store is live" card
  // appears automatically on first app open without requiring a reload.
  useEffect(() => {
    if (authLoading || !userId) return;
    let active = true;
    let refreshId = 0;
    const currentId = ++refreshId;
    void loadDashboard(userId, () => active && currentId === refreshId);
    return () => { active = false; };
  }, [authLoading, userId]);

  // Show the last known store details instantly while fresh data loads,
  // so the share card is there the moment the app opens.
  useEffect(() => {
    if (!userId) return;
    AsyncStorage.getItem(`vb-home-store-${userId}`)
      .then((saved) => {
        if (!saved) return;
        const cached = JSON.parse(saved);
        setBusinessName((current) => current || cached.business_name || "");
        setSlug((current) => current || cached.slug || null);
        if (cached.currency_code) setCurrencyCode(cached.currency_code);
        if (cached.contact_preference) {
          setContactPreference(cached.contact_preference as ContactPreference);
        }
        setStoreStatus((current) => (current === "loading" ? "ready" : current));
      })
      .catch(() => {});
  }, [userId]);

  // Used by the "Try again" button on the share card
  function retryHome() {
    if (!userId) return;
    setStoreStatus("loading");
    void loadDashboard(userId, () => true);
  }

  const storeLink = slug ? `${STORE_BASE_URL}/store/${slug}` : "";
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(storeLink)}`;
  const shareMessage = `Check out ${businessName || "my store"} on VendorBoost: ${storeLink}`;

  function openQrCode() {
    if (!slug) {
      Alert.alert("No store yet", "Finish setting up your business first.");
      return;
    }
    setQrVisible(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 200,
    }).start();
  }

  function closeQrCode() {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setQrVisible(false);
    });
  }

  function openShareModal() {
    setShareVisible(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      damping: 20,
      stiffness: 200,
    }).start();
  }

  function closeShareModal() {
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShareVisible(false);
    });
  }

  function previewCustomerStore() {
    if (!slug) return;
    router.push(`/store/${slug}`);
  }

  function shareOnWhatsApp() {
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`);
  }

  function shareToPlatform(platform: string) {
    const url = encodeURIComponent(storeLink);
    const text = encodeURIComponent(shareMessage);

    switch (platform) {
      case "whatsapp":
        Linking.openURL(`https://wa.me/?text=${text}`);
        break;
      case "facebook":
        Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${url}`);
        break;
      case "instagram":
        // Instagram doesn't support direct web sharing — copy link instead
        Clipboard.setStringAsync(storeLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        Alert.alert(
          "Link copied",
          "Your store link has been copied. Paste it into Instagram to share."
        );
        break;
      case "messenger":
        Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${url}`);
        break;
      case "telegram":
        Linking.openURL(`https://t.me/share/url?url=${url}&text=${text}`);
        break;
      case "twitter":
        Linking.openURL(`https://twitter.com/intent/tweet?url=${url}&text=${text}`);
        break;
      case "sms":
        Linking.openURL(`sms:?body=${text}`);
        break;
    }
    closeShareModal();
  }

  function copyLink() {
    Clipboard.setStringAsync(storeLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const needsAttention = pendingCount > 0 || lowProduct !== null;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.title}>{businessName || "Your store"}</Text>
          </View>
          {slug ? (
            <Pressable style={styles.livePill} onPress={previewCustomerStore}>
              <View style={styles.liveDotOuter}>
                <View style={styles.liveDot} />
              </View>
              <Text style={styles.livePillText}>Customer Store ↗</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Share card: the most important thing a vendor does */}
        {slug ? (
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>Your store is live</Text>
            <Text style={styles.heroTitle}>Share it so customers can order</Text>

            <Pressable style={styles.linkBox} onPress={copyLink}>
              <Text style={styles.linkText} numberOfLines={1}>
                {storeLink}
              </Text>
              <View style={styles.copyButton}>
                <Feather name="copy" size={15} color="white" />
              </View>
            </Pressable>

            {copied ? <Text style={styles.copiedText}>✓ Copied!</Text> : null}

            <View style={styles.heroButtons}>
              <Pressable
                style={styles.heroWhite}
                onPress={openShareModal}
              >
                <Feather name="share-2" size={18} color={colors.primary} />
                <Text style={styles.heroWhiteText}>Share</Text>
              </Pressable>

              <Pressable style={styles.heroOutline} onPress={openQrCode}>
                <Feather name="maximize" size={17} color="white" />
                <Text style={styles.heroOutlineText}>QR Code</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          // The card is ALWAYS here. Until the link is known it shows a
          // loading message (or a "Try again" button if loading failed).
          <View style={styles.hero}>
            {storeStatus === "failed" ? (
              <>
                <Text style={styles.heroTitle}>
                  We couldn&apos;t load your store link
                </Text>
                <Pressable style={styles.heroWhite} onPress={retryHome}>
                  <Feather name="refresh-cw" size={18} color={colors.primary} />
                  <Text style={styles.heroWhiteText}>Try again</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.heroLabel}>Your store</Text>
                <Text style={styles.heroTitle}>Loading your store link…</Text>
                <ActivityIndicator color="white" />
              </>
            )}
          </View>
        )}

      {/* Things the vendor should deal with */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your next steps</Text>

        {pendingCount > 0 ? (
          <View style={styles.attentionRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.attentionTitle}>
                {pendingCount} new {pendingCount === 1 ? "order" : "orders"}
              </Text>
              <Text style={styles.attentionHint}>Waiting for you to confirm</Text>
            </View>
            <View style={styles.attentionButton}>
              <Button
                title="Review"
                onPress={() => router.push("/(tabs)/orders")}
              />
            </View>
          </View>
        ) : null}

        {pendingCount > 0 && lowProduct ? <View style={styles.divider} /> : null}

        {lowProduct ? (
          <View style={styles.attentionRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.attentionTitle}>
                {lowProduct.name} is {lowProduct.stock === 0 ? "sold out" : "low"}
              </Text>
              <Text style={styles.attentionHint}>
                {lowProduct.stock === 0
                  ? "Restock it to sell again"
                  : `${lowProduct.stock} left in stock`}
              </Text>
            </View>
            <View style={styles.attentionButton}>
              <Button
                title="Restock"
                variant="secondary"
                onPress={() =>
                  router.push(`/edit-product/${lowProduct.id}` as Href)
                }
              />
            </View>
          </View>
        ) : null}

        {!needsAttention ? (
          <Text style={styles.allGood}>You&apos;re all caught up. 🎉</Text>
        ) : null}
      </View>

      {/* Quick numbers */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber} numberOfLines={1} adjustsFontSizeToFit>
            {compactNumber(productCount)}
          </Text>
          <Text style={styles.statLabel}>Products</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber} numberOfLines={1} adjustsFontSizeToFit>
            {compactNumber(ordersThisWeek)}
          </Text>
          <Text style={styles.statLabel}>Orders this week</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber} numberOfLines={1} adjustsFontSizeToFit>
            {shortMoney(confirmedSales, currencyCode)}
          </Text>
          <Text style={styles.statLabel}>Confirmed sales</Text>
        </View>
      </View>
    </ScrollView>

      {/* QR Code Modal */}
      <Modal
        visible={qrVisible}
        transparent
        animationType="fade"
        onRequestClose={closeQrCode}
      >
        <Pressable style={styles.qrOverlay} onPress={closeQrCode}>
          <Animated.View
            style={[
              styles.qrSheet,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Pressable onPress={() => {}}>
              <View style={styles.qrHandle} />
              <Text style={styles.qrTitle}>Store QR Code</Text>

              <View style={styles.qrImageContainer}>
                <Image
                  source={{ uri: qrCodeUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              </View>

              <Text style={styles.qrMessage}>
                Ask customers to scan this QR code to view your products!
              </Text>

              <Pressable style={styles.qrCloseButton} onPress={closeQrCode}>
                <Text style={styles.qrCloseText}>Close</Text>
              </Pressable>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      {/* Share Modal — bottom sheet with multi-platform sharing options */}
      <Modal
        visible={shareVisible}
        transparent
        animationType="fade"
        onRequestClose={closeShareModal}
      >
        <Pressable style={styles.qrOverlay} onPress={closeShareModal}>
          <Animated.View
            style={[
              styles.qrSheet,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <Pressable onPress={() => {}}>
              <View style={styles.qrHandle} />
              <Text style={styles.qrTitle}>Share your store</Text>

              <Text style={styles.shareStoreName} numberOfLines={1}>
                {businessName || "Your store"}
              </Text>


              <View style={styles.shareGrid}>
                {SHARE_OPTIONS.map((option) => (
                  <Pressable
                    key={option.key}
                    style={styles.shareItem}
                    onPress={() => shareToPlatform(option.key)}
                  >
                    <View style={styles.shareLogoTile}>
                      <FontAwesome6
                        name={option.icon as any}
                        brand={option.brand}
                        solid={!option.brand}
                        size={30}
                        color={option.color}
                      />
                    </View>
                    <Text style={styles.shareLabel}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.shareCancel}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={closeShareModal}
                />
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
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
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 30,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 20,
  },

  greeting: {
    fontSize: 14,
    color: colors.textSecondary,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.text,
  },

  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "#CFEAD6",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.full,
  },

  liveDotOuter: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(34, 197, 94, 0.22)",
    justifyContent: "center",
    alignItems: "center",
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#16A34A",
  },

  livePillText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primaryPressed,
  },

  // ---- Share card ----
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.hero,
    padding: 20,
    marginBottom: 16,
  },

  heroLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.successBg,
  },

  heroTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "white",
    marginTop: 6,
    marginBottom: 14,
  },

  linkBox: {
    backgroundColor: colors.primaryPressed,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  linkText: {
    flex: 1,
    fontSize: 13,
    color: "white",
  },

  copyButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.primaryPressed,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },

  copiedText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.successBg,
    marginBottom: 8,
  },

  heroButtons: {
    flexDirection: "row",
    gap: 10,
  },

  heroWhite: {
    flex: 1,
    height: 48,
    borderRadius: radius.input,
    backgroundColor: "white",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  heroWhiteText: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.primary,
  },

  heroOutline: {
    flex: 1,
    height: 48,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.45)",
    backgroundColor: "rgba(255,255,255,0.12)",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
  },

  heroOutlineText: {
    fontSize: 15,
    fontWeight: "600",
    color: "white",
  },

  heroMore: {
    width: 48,
    height: 48,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.45)",
    backgroundColor: "rgba(255,255,255,0.12)",
    justifyContent: "center",
    alignItems: "center",
  },

  // ---- Needs attention ----
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 12,
  },

  attentionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  attentionTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },

  attentionHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },

  attentionButton: {
    width: 100,
  },

  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginVertical: 12,
  },

  allGood: {
    fontSize: 15,
    color: colors.textSecondary,
  },

  // ---- Stats ----
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },

  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 12,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  statNumber: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.text,
  },

  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },

  // QR Code Modal styles
  qrOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },

  qrSheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 32,
    paddingBottom: 40,
    paddingTop: 12,
    alignItems: "center",
  },

  qrHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
    alignSelf: "center",
    marginBottom: 20,
  },

  qrTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 24,
    textAlign: "center",
  },

  qrImageContainer: {
    width: 220,
    height: 220,
    borderRadius: 16,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 20,
    alignSelf: "center",
  },

  qrImage: {
    width: 200,
    height: 200,
  },

  qrMessage: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },

  qrCloseButton: {
    alignSelf: "center",
    backgroundColor: "forestgreen",
    paddingVertical: 10,
    paddingHorizontal: 32,
    borderRadius: 10,
  },

  qrCloseText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },

  // "Share your store" sheet
  shareStoreName: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: -16,
    marginBottom: 14,
  },

  shareLinkPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
    backgroundColor: colors.divider,
    borderRadius: radius.input,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
  },

  shareLinkText: {
    flex: 1,
    fontSize: 13,
    color: colors.textSecondary,
  },

  shareGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignSelf: "stretch",
    rowGap: 18,
    marginBottom: 22,
  },

  shareItem: {
    width: "25%",
    alignItems: "center",
    gap: 8,
  },

  shareLogoTile: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  shareLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },

  shareCancel: {
    alignSelf: "stretch",
  },
});

