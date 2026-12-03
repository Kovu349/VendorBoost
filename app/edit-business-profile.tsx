import { supabase } from "@/lib/supabase";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { Feather } from "@expo/vector-icons";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

/**
 * Generate a URL-friendly slug from a business name.
 * Same logic as business-setup.tsx.
 */
function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim()
    .replace(/^-|-$/g, "");

  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${base}-${suffix}`;
}

export default function EditBusinessProfileScreen() {
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [existingLogoUrl, setExistingLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.back();
        return;
      }

      setEmail(user.email ?? "");

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          // No profile row exists — send user to business setup
          router.replace("/business-setup");
        } else {
          Alert.alert("Error", "Could not load your business profile.");
          router.back();
        }
        return;
      }

      setBusinessName(data.business_name || "");
      setPhone(data.phone || "");
      setCategory(data.category || "");

      if (data.logo_url) {
        setLogo(data.logo_url);
        setExistingLogoUrl(data.logo_url);
      }

      setLoading(false);
    }

    loadProfile();
  }, []);

  async function uploadLogo(uri: string): Promise<string> {
    const file = new File(uri);
    const arrayBuffer = await file.arrayBuffer();
    const fileName = `logo-${Date.now()}.jpg`;

    const { data, error } = await supabase.storage
      .from("product-images")
      .upload(fileName, arrayBuffer, {
        contentType: "image/jpeg",
      });

    if (error) throw error;

    return supabase.storage
      .from("product-images")
      .getPublicUrl(data.path)
      .data.publicUrl;
  }

  async function saveProfile() {
    if (!businessName.trim()) {
      Alert.alert("Missing info", "Please enter your store name.");
      return;
    }

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      return;
    }

    let logoUrl = existingLogoUrl;

    if (logo && logo !== existingLogoUrl) {
      try {
        logoUrl = await uploadLogo(logo);
      } catch (error) {
        console.error("Store logo upload failed:", error);
        Alert.alert(
          "Couldn't upload your logo",
          getUserFriendlyErrorMessage(
            error,
            "Check your connection and try again."
          )
        );
        setSaving(false);
        return;
      }
    }

    // Regenerate the slug if the business name changed
    const slug = generateSlug(businessName.trim());

    const { error } = await supabase
      .from("profiles")
      .update({
        business_name: businessName.trim(),
        phone: phone.trim(),
        category: category.trim(),
        logo_url: logoUrl,
        slug,
      })
      .eq("user_id", user.id);

    setSaving(false);

    if (error) {
      console.error("Business profile update failed:", error);
      Alert.alert(
        "Couldn't save your business profile",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    Alert.alert("Saved", "Your business profile has been updated.");
    router.back();
  }

  async function pickLogo() {
    Alert.alert("Store Logo", "Choose where to get your logo.", [
      { text: "Take Photo", onPress: openCamera },
      { text: "Choose from Gallery", onPress: openGallery },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function openGallery() {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission Needed", "Please allow access to your photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setLogo(result.assets[0].uri);
    }
  }

  async function openCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission Needed", "Please allow access to your camera.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setLogo(result.assets[0].uri);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="forestgreen" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color="black" />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Business Profile</Text>
        </View>

        <Pressable style={styles.logoPicker} onPress={pickLogo}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.logoPreview} />
          ) : (
            <>
              <Feather name="camera" size={32} color="gray" />
              <Text style={styles.logoHint}>Tap to add store logo</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.fieldLabel}>Store Name</Text>
        <TextInput
          placeholder="Business name"
          placeholderTextColor="#6B7280"
          value={businessName}
          onChangeText={setBusinessName}
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Phone Number</Text>
        <TextInput
          placeholder="Phone number"
          placeholderTextColor="#6B7280"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Store Category</Text>
        <TextInput
          placeholder="e.g. Electronics, Fashion, Food"
          placeholderTextColor="#6B7280"
          value={category}
          onChangeText={setCategory}
          style={styles.input}
        />

        {/* Account email — read only for now (login email, lives in auth) */}
        <View style={styles.emailBox}>
          <View style={styles.emailIcon}>
            <Feather name="mail" size={18} color="forestgreen" />
          </View>
          <View style={styles.emailTextWrap}>
            <Text style={styles.emailLabel}>Account email</Text>
            <Text style={styles.emailValue}>{email}</Text>
          </View>
        </View>

        <Text style={styles.emailHint}>
          This is the email you log in with. It can't be changed from this screen.
        </Text>

        <Pressable
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={saveProfile}
          disabled={saving}
        >
          <Text style={styles.buttonText}>
            {saving ? "Saving..." : "Save Changes"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 60,
    backgroundColor: "#F8FAF8",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAF8",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
    position: "relative",
  },

  backButton: {
    position: "absolute",
    left: 0,
    zIndex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "600",
  },

  logoPicker: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
    overflow: "hidden",
  },

  logoPreview: {
    width: "100%",
    height: "100%",
  },

  logoHint: {
    marginTop: 8,
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    paddingHorizontal: 8,
  },

  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 18,
    backgroundColor: "#fff",
  },

  // Display-only email box (matches the input style)
  emailBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    marginBottom: 6,
  },

  emailIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#EAF7EA",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  emailTextWrap: {
    flex: 1,
  },

  emailLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
    letterSpacing: 0.5,
  },

  emailValue: {
    fontSize: 16,
    fontWeight: "500",
    color: "#111827",
    marginTop: 2,
  },

  emailHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 18,
    paddingHorizontal: 4,
  },

  button: {
    backgroundColor: "forestgreen",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },

  buttonDisabled: {
    opacity: 0.7,
  },

  buttonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});
