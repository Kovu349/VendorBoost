import SettingsRow from "@/components/ui/SettingsRow";
import { supabase } from "@/lib/supabase";
import { STORE_BASE_URL } from "@/lib/config";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { Feather } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type BusinessProfile = {
  business_name: string;
  phone: string;
  category: string;
  logo_url?: string;
};

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function ProfileScreen() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useFocusEffect(
    useCallback(() => {
      async function loadProfile() {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("business_name, phone, category, logo_url, slug")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) {
          console.error("Business profile load failed:", error);
          Alert.alert(
            "Couldn't load your profile",
            getUserFriendlyErrorMessage(
              error,
              "Please check your connection and try again."
            )
          );
        } else {
          setProfile(data);
          setSlug(data?.slug ?? null);
        }

        setLoading(false);
      }

      loadProfile();
    }, [])
  );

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

  function openEditProfile() {
    router.push("/edit-business-profile");
  }

  async function logOut() {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await supabase.auth.signOut();
          router.replace("/login");
        },
      },
    ]);
  }

  // Delete Account — this runs on the PHONE, but the phone alone can't
  // delete the account. Only the server (the Edge Function) has the secret
  // key needed for that, so we ask the server to do it for us.
  function deleteAccount() {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your store, your products, and your account. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: confirmDelete },
      ]
    );
  }

  async function confirmDelete() {
    // Don't let the Delete action run twice while we're waiting
    if (deleting) return;
    setDeleting(true);

    try {
      // Tell the server side to delete everything.
      // supabase-js automatically sends the logged-in user's token,
      // so the server knows WHO is asking.
      const { error } = await supabase.functions.invoke("delete-account");

      if (error) {
        console.error("Account deletion failed:", error);
        Alert.alert(
          "Couldn't delete your account",
          getUserFriendlyErrorMessage(
            error,
            "Please try again. If the problem continues, contact support."
          )
        );
        setDeleting(false);
        return;
      }

      // The account is gone, so the session is useless now.
      // signOut might fail because the account no longer exists — that's
      // fine, so we swallow the error and go straight to the login screen.
      await supabase.auth.signOut().catch(() => {});
      router.replace("/login");
    } catch (err) {
      console.error("Account deletion request failed:", err);
      Alert.alert(
        "Couldn't delete your account",
        getUserFriendlyErrorMessage(
          err,
          "Please try again. If the problem continues, contact support."
        )
      );
      setDeleting(false);
    }
  }

  const storeUrl = slug ? `${STORE_BASE_URL}/store/${slug}` : "";
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(storeUrl)}`;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="forestgreen" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle}>Profile</Text>
        <Text style={styles.screenSubtitle}>
          Manage your business and account settings.
        </Text>

        {/* Business identity header */}
        <View style={styles.identityCard}>
          <View style={styles.logoCircle}>
            {profile?.logo_url ? (
              <Image source={{ uri: profile.logo_url }} style={styles.logo} />
            ) : (
              <Feather name="shopping-bag" size={40} color="#9CA3AF" />
            )}
          </View>

          <Text style={styles.businessName}>
            {profile?.business_name || "Your Business"}
          </Text>

          {profile?.category ? (
            <Text style={styles.metaText}>{profile.category}</Text>
          ) : null}

          {profile?.phone ? (
            <Text style={styles.metaText}>{profile.phone}</Text>
          ) : null}

          <Pressable style={styles.editProfileButton} onPress={openEditProfile}>
            <Text style={styles.editProfileText}>Edit Business Profile</Text>
          </Pressable>
        </View>

        {/* Store management */}
        <Text style={styles.sectionLabel}>STORE MANAGEMENT</Text>
        <View style={styles.card}>
          <SettingsRow
            icon="maximize"
            label="QR Code"
            onPress={openQrCode}
          />
        </View>

        {/* Account */}
        <Text style={styles.sectionLabel}>ACCOUNT</Text>
        <View style={styles.card}>
          <SettingsRow
            icon="lock"
            label="Change Password"
            onPress={() => router.push("/change-password")}
          />
          <View style={styles.divider} />
          <SettingsRow icon="log-out" label="Log Out" onPress={logOut} danger />
          <View style={styles.divider} />
          <SettingsRow
            icon="trash-2"
            label="Delete Account"
            onPress={deleteAccount}
            danger
          />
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

              <Text style={styles.qrUrl} numberOfLines={1}>
                {storeUrl}
              </Text>

              <Pressable style={styles.qrCloseButton} onPress={closeQrCode}>
                <Text style={styles.qrCloseText}>Close</Text>
              </Pressable>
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
    backgroundColor: "#F8FAF8",
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAF8",
  },

  screenTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#111827",
  },

  screenSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginTop: 6,
    marginBottom: 24,
  },

  identityCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 28,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },

  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 16,
  },

  logo: {
    width: "100%",
    height: "100%",
  },

  businessName: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },

  metaText: {
    fontSize: 15,
    color: "#6B7280",
    marginTop: 6,
    textAlign: "center",
  },

  editProfileButton: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "forestgreen",
  },

  editProfileText: {
    color: "forestgreen",
    fontWeight: "600",
    fontSize: 14,
  },

  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },

  card: {
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },

  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginLeft: 64,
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
  },

  qrImage: {
    width: 200,
    height: 200,
  },

  qrMessage: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 22,
  },

  qrUrl: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 24,
  },

  qrCloseButton: {
    backgroundColor: "forestgreen",
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 12,
  },

  qrCloseText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});