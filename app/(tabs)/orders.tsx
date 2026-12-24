import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatPrice, getDialCode } from "@/lib/countries";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { ContactPreference, openContact } from "@/lib/whatsapp";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

type OrderItem = {
  quantity: number;
  price_at_sale: number;
  products: { name: string } | null;
};

type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  status: string;
  total: number;
  currency_code?: string;
  notes: string | null;
  created_at: string;
  order_items: OrderItem[];
};

// An order moves through three steps: Pending -> Confirmed -> Done.
// Vendors can also archive Done orders to clear their view without losing history.
const tabs = [
  { label: "New", status: "Pending" },
  { label: "Confirmed", status: "Confirmed" },
  { label: "Done", status: "Done" },
  { label: "Archived", status: "Archived" },
  { label: "Cancelled", status: "Cancelled" },
];

// Customers can only be reached by phone, so social/email preferences
// fall back to WhatsApp for order messages.
const CONTACT_LABELS = {
  whatsapp: "Message",
  sms: "Send SMS",
  call: "Call",
} as const;

type PhonePreference = keyof typeof CONTACT_LABELS;

export default function OrdersScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [contactPreference, setContactPreference] =
    useState<ContactPreference>("whatsapp");
  const [countryCode, setCountryCode] = useState<string>("NG");
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("Pending");

  async function getOrders(
    userId?: string,
    isCurrent: () => boolean = () => true
  ) {
    let vendorId = userId;
    if (!vendorId) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) {
        console.error("ORDERS AUTH LOOKUP ERROR:", authError);
        setLoading(false);
        return;
      }
      if (!user) {
        setNeedsLogin(true);
        setLoading(false);
        return;
      }
      vendorId = user.id;
    }

    const [ordersResult, profileResult] = await Promise.all([
      supabase
        .from("orders")
        .select("*, order_items(quantity, price_at_sale, products(name))")
        .eq("user_id", vendorId)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("contact_preference, country_code")
        .eq("user_id", vendorId)
        .maybeSingle(),
    ]);

    if (!isCurrent()) return;

    if (ordersResult.error) {
      console.error("ORDERS FETCH ERROR:", ordersResult.error);
      setLoading(false);
      return;
    }

    if (profileResult.data) {
      setContactPreference(
        (profileResult.data.contact_preference || "whatsapp") as ContactPreference
      );
      if (profileResult.data.country_code) {
        setCountryCode(profileResult.data.country_code);
      }
    }

    setNeedsLogin(false);
    setOrders(ordersResult.data || []);
    setLoading(false);
  }

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let refreshId = 0;
      let channel: ReturnType<typeof supabase.channel> | null = null;

      async function startOrders() {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (error) {
          console.error("ORDERS AUTH LOOKUP ERROR:", error);
          setLoading(false);
          return;
        }
        if (!user) {
          setNeedsLogin(true);
          setLoading(false);
          return;
        }

        const refresh = () => {
          if (!active) return;
          const currentId = ++refreshId;
          void getOrders(user.id, () => active && currentId === refreshId);
        };

        channel = supabase
          .channel(`orders-${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "orders",
              filter: `user_id=eq.${user.id}`,
            },
            refresh
          )
          .subscribe((status, subscriptionError) => {
            if (status === "SUBSCRIBED") {
              refresh();
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              console.error("ORDERS REALTIME SUBSCRIPTION ERROR:", subscriptionError);
            }
          });

        refresh();
      }

      void startOrders();

      return () => {
        active = false;
        if (channel) {
          void supabase.removeChannel(channel).catch((error) => {
            console.error("ORDERS REALTIME CLEANUP ERROR:", error);
          });
        }
      };
    }, [])
  );

  async function updateStatus(orderId: string, newStatus: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (error) {
      Alert.alert(
        "Couldn't update this order",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    getOrders();
  }

  function archiveOrder(orderId: string) {
    Alert.alert(
      "Archive order",
      "This hides the order from your Done list. You can still find it under Archived.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Archive", onPress: () => updateStatus(orderId, "Archived") },
      ]
    );
  }

  async function cancelOrder(orderId: string) {
    const { error } = await supabase.rpc("cancel_order", {
      p_order_id: orderId,
    });

    if (error) {
      Alert.alert(
        "Couldn't cancel this order",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    getOrders();
  }

  function confirmCancel(orderId: string) {
    Alert.alert(
      "Cancel order",
      "The items go back into your stock and the order moves to Cancelled. This cannot be undone.",
      [
        { text: "Keep order", style: "cancel" },
        {
          text: "Cancel order",
          style: "destructive",
          onPress: () => cancelOrder(orderId),
        },
      ]
    );
  }

  function phonePreference(): PhonePreference {
    if (contactPreference === "sms") return "sms";
    if (contactPreference === "call") return "call";
    return "whatsapp";
  }

  function messageCustomer(order: Order) {
    const message = `Hi ${order.customer_name}, thank you for your order!`;
    openContact(
      order.customer_phone,
      phonePreference(),
      message,
      getDialCode(countryCode)
    );
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString();
  }

  function countFor(status: string) {
    return orders.filter((order) => order.status === status).length;
  }

  const shownOrders = orders.filter((order) => order.status === selectedStatus);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (needsLogin) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Orders</Text>
        <Text style={styles.subtitle}>Placed on your store link</Text>
        <View style={styles.emptyState}>
          <Feather name="log-in" size={44} color={colors.textSecondary} />
          <Text style={styles.emptyTitle}>You&apos;re not logged in</Text>
          <Text style={styles.emptyText}>
            Log in to see the orders for your store.
          </Text>
          <View style={styles.emptyButton}>
            <Button title="Log in" onPress={() => router.push("/login")} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Orders</Text>
      <Text style={styles.subtitle}>Placed on your store link</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={styles.chipScroll}
      >
        {tabs.map((tab) => (
          <Chip
            key={tab.status}
            label={`${tab.label} ${countFor(tab.status)}`}
            selected={selectedStatus === tab.status}
            onPress={() => setSelectedStatus(tab.status)}
          />
        ))}
      </ScrollView>

      <FlatList
        data={shownOrders}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20, gap: 14 }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="shopping-bag" size={44} color={colors.textSecondary} />
            <Text style={styles.emptyTitle}>
              {orders.length === 0 ? "No orders yet" : "Nothing here"}
            </Text>
            <Text style={styles.emptyText}>
              {orders.length === 0
                ? "Share your store link so customers can start ordering!"
                : "Orders in this step will show up here."}
            </Text>
            {orders.length === 0 ? (
              <View style={styles.emptyButton}>
                <Button
                  title="Share my store"
                  onPress={() => router.push("/(tabs)")}
                />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          let tone: "warning" | "success" | "danger" | "neutral" = "neutral";
          if (item.status === "Pending") tone = "warning";
          if (item.status === "Confirmed") tone = "success";
          if (item.status === "Cancelled") tone = "danger";

          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{item.customer_name}</Text>
                  <Text style={styles.customerPhone}>{item.customer_phone}</Text>
                </View>
                <StatusBadge label={item.status} tone={tone} />
              </View>

              <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>

              <View style={styles.itemsBox}>
                {item.order_items.map((oi, index) => (
                  <Text key={index} style={styles.itemLine}>
                    {oi.products?.name ?? "Product"} × {oi.quantity} —{" "}
                    {formatPrice(oi.price_at_sale * oi.quantity, item.currency_code)}
                  </Text>
                ))}
              </View>

              {item.notes ? (
                <Text style={styles.notesText}>Note: {item.notes}</Text>
              ) : null}

              <Text style={styles.totalText}>
                Total: {formatPrice(Number(item.total), item.currency_code)}
              </Text>

              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button
                    title={CONTACT_LABELS[phonePreference()]}
                    variant="secondary"
                    onPress={() => messageCustomer(item)}
                  />
                </View>

                {item.status === "Pending" ? (
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Confirm"
                      onPress={() => updateStatus(item.id, "Confirmed")}
                    />
                  </View>
                ) : null}

                {item.status === "Confirmed" ? (
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Mark as done"
                      onPress={() => updateStatus(item.id, "Done")}
                    />
                  </View>
                ) : null}

                {item.status === "Done" ? (
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Archive"
                      variant="secondary"
                      onPress={() => archiveOrder(item.id)}
                    />
                  </View>
                ) : null}
              </View>

              {item.status === "Pending" || item.status === "Confirmed" ? (
                <Pressable
                  style={styles.cancelLink}
                  onPress={() => confirmCancel(item.id)}
                >
                  <Text style={styles.cancelLinkText}>Cancel order</Text>
                </Pressable>
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 16,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
    marginBottom: 24,
  },

  chipScroll: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 24,
  },

  chipRow: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 8,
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
    lineHeight: 22,
  },

  emptyButton: {
    width: 200,
    marginTop: 20,
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  customerName: {
    fontSize: 17,
    fontWeight: "bold",
    color: colors.text,
  },

  customerPhone: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },

  dateText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
  },

  itemsBox: {
    borderTopWidth: 1,
    borderColor: colors.divider,
    marginTop: 12,
    paddingTop: 10,
  },

  itemLine: {
    fontSize: 14,
    color: colors.neutralText,
    marginBottom: 4,
  },

  notesText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    fontStyle: "italic",
  },

  totalText: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.text,
    marginTop: 10,
    marginBottom: 14,
  },

  actions: {
    flexDirection: "row",
    gap: 10,
  },

  cancelLink: {
    alignSelf: "center",
    paddingVertical: 10,
    marginTop: 6,
  },

  cancelLinkText: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.danger,
  },
});
