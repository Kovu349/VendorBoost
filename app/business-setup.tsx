import { useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import StepBar from "@/components/ui/StepBar";
import TextField from "@/components/ui/TextField";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";

const categories = ["Fashion", "Food", "Beauty", "Electronics", "Home", "Other"];

/**
 * Generate a URL-friendly slug from a business name.
 * Example: "Ayo's Fashions!" -> "ayos-fashions-4281"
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

export default function BusinessSetupScreen() {
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function finishSetup() {
    if (!businessName.trim()) {
      Alert.alert("Missing info", "Please enter your store name.");
      return;
    }

    if (!phone.trim()) {
      Alert.alert("Missing info", "Please enter your WhatsApp number.");
      return;
    }

    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      Alert.alert("Sign in required", "Please sign in again to finish setting up your store.");
      setLoading(false);
      return;
    }

    // Upload logo if one was picked
    let logoUrl: string | null = null;

    if (logo) {
      const formData = new FormData();
      const fileName = `logo-${Date.now()}.jpg`;

      formData.append("file", {
        uri: logo,
        name: fileName,
        type: "image/jpeg",
      } as any);

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(fileName, formData, {
          contentType: "image/jpeg",
        });

      if (uploadError) {
        console.error("Store logo upload failed:", uploadError);
        Alert.alert(
          "Couldn't upload your logo",
          getUserFriendlyErrorMessage(
            uploadError,
            "Check your connection and try again."
          )
        );
        setLoading(false);
        return;
      } else {
        logoUrl = supabase.storage
          .from("product-images")
          .getPublicUrl(uploadData.path)
          .data.publicUrl;
      }
    }

    const slug = generateSlug(businessName.trim());

    const { error } = await supabase.from("profiles").insert({
      user_id: user.id,
      business_name: businessName.trim(),
      phone: phone.trim(),
      category: category.trim(),
      logo_url: logoUrl,
      slug,
    });

    if (error) {
      console.error("Business profile creation failed:", error);
      Alert.alert(
        "Couldn't set up your store",
        getUserFriendlyErrorMessage(
          error,
          "Please try again. Your information hasn't been saved yet."
        )
      );
      setLoading(false);
      return;
    }

    // Step 3: show the "Your store is live" screen and pass it the slug
    router.replace({ pathname: "/store-live", params: { slug } });
    setLoading(false);
  }

  async function pickLogo() {
    Alert.alert("Store Logo", "Choose where to get your logo.", [
      { text: "Take Photo", onPress: openCamera },
      { text: "Choose from Gallery", onPress: openGallery },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function openGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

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

  return (
    // KeyboardAvoidingView shrinks the screen when the keyboard opens,
    // so the ScrollView inside can scroll the focused input into view.
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepBar}>
          <StepBar step={2} />
        </View>

        <Text style={styles.title}>Set up your store</Text>
        <Text style={styles.subtitle}>Step 2 of 3 · takes about a minute</Text>

        <Pressable style={styles.logoPicker} onPress={pickLogo}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.logoPreview} />
          ) : (
            <>
              <Feather name="camera" size={32} color={colors.textSecondary} />
              <Text style={styles.logoHint}>Add store logo (optional)</Text>
            </>
          )}
        </Pressable>

        <TextField
          label="Store name"
          placeholder="e.g. Ada's Fabrics"
          value={businessName}
          onChangeText={setBusinessName}
        />

        <Text style={styles.fieldLabel}>What do you sell?</Text>
        <View style={styles.chipRow}>
          {categories.map((item) => (
            <Chip
              key={item}
              label={item}
              selected={category === item}
              onPress={() => setCategory(item)}
            />
          ))}
        </View>

        <TextField
          label="WhatsApp number"
          placeholder="+234 801 234 5678"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <Text style={styles.hint}>Customers tap this to chat with you.</Text>

        <Button title="Create my store" onPress={finishSetup} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 100,
    backgroundColor: colors.background,
  },

  stepBar: {
    marginBottom: 24,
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

  logoPicker: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: "dashed",
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
    overflow: "hidden",
  },

  logoPreview: {
    width: "100%",
    height: "100%",
  },

  logoHint: {
    marginTop: 6,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 10,
  },

  fieldLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.neutralText,
    marginBottom: 6,
  },

  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },

  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: -10,
    marginBottom: 24,
  },
});
