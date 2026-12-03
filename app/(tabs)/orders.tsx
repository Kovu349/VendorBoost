import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import StatusBadge from "@/components/ui/StatusBadge";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { whatsappLink } from "@/lib/whatsapp";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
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
  notes: string | null;
  created_at: string;
  order_items: OrderItem[];
};

// An order moves through three steps: Pending -> Confirmed -> Done.
// The tab names shown to the vendor are on the left.
const tabs = [
  { label: "New", status: "Pending" },
  { label: "Confirmed", status: "Confirmed" },
  { label: "Done", status: "Done" },
];

export default function OrdersScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("Pending");

  // Fetch this vendor's orders, newest first.
  // The nested select pulls each order's items AND the product names:
  // order_items -> products
  async function getOrders() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Nobody is logged in (e.g. someone browsing the public website).
    // Show a friendly message instead of a never-ending spinner.
    if (!user) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(quantity, price_at_sale, products(name))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.log("ORDERS FETCH ERROR:", error);
      setLoading(false);
      return;
    }

    setOrders(data || []);
    setLoading(false);
  }

  // Refresh the list every time the user opens this tab
  useFocusEffect(
    useCallback(() => {
      getOrders();
    }, [])
  );

  // Move an order to its next step (Confirmed or Done)
  async function updateStatus(orderId: string, newStatus: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (error) {
      console.error("Order status update failed:", error);
      Alert.alert(
        "Couldn't update this order",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    // Reload so the list shows the new status
    getOrders();
  }

  function messageCustomer(order: Order) {
    const message = `Hi ${order.customer_name}, thank you for your order!`;
    Linking.openURL(whatsappLink(order.customer_phone, message));
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString();
  }

  // Count how many orders are in each step (shown on the tabs)
  function countFor(status: string) {
    return orders.filter((order) => order.status === status).length;
  }

  // Only show orders for the selected tab
  const shownOrders = orders.filter((order) => order.status === selectedStatus);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Not logged in yet — invite them to log in (mostly for the public web)
  if (needsLogin) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Orders</Text>
        <Text style={styles.subtitle}>Placed on your store link</Text>
        <View style={styles.emptyState}>
          <Feather name="log-in" size={44} color={colors.textSecondary} />
          <Text style={styles.emptyTitle}>You're not logged in</Text>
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

      <View style={styles.chipRow}>
        {tabs.map((tab) => (
          <Chip
            key={tab.status}
            label={`${tab.label} ${countFor(tab.status)}`}
            selected={selectedStatus === tab.status}
            onPress={() => setSelectedStatus(tab.status)}
          />
        ))}
      </View>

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
          let tone: "warning" | "success" | "neutral" = "neutral";
          if (item.status === "Pending") tone = "warning";
          if (item.status === "Confirmed") tone = "success";

          return (
            <View style={styles.card}>
              {/* Top row: customer + status */}
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{item.customer_name}</Text>
                  <Text style={styles.customerPhone}>{item.customer_phone}</Text>
                </View>
                <StatusBadge label={item.status} tone={tone} />
              </View>

              <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>

              {/* Line items */}
              <View style={styles.itemsBox}>
                {item.order_items.map((oi, index) => (
                  <Text key={index} style={styles.itemLine}>
                    {oi.products?.name ?? "Product"} × {oi.quantity} — ₦
                    {(oi.price_at_sale * oi.quantity).toLocaleString()}
                  </Text>
                ))}
              </View>

              {item.notes ? (
                <Text style={styles.notesText}>Note: {item.notes}</Text>
              ) : null}

              <Text style={styles.totalText}>
                Total: ₦{Number(item.total).toLocaleString()}
              </Text>

              {/* Actions */}
              <View style={styles.actions}>
                <View style={{ flex: 1 }}>
                  <Button
                    title="WhatsApp"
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
              </View>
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
    paddingTop: 60,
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
    marginBottom: 16,
  },

  chipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },

  // ---- Empty state ----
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

  // ---- Order card ----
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
});
