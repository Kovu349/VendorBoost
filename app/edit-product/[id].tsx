import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { Feather } from "@expo/vector-icons";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { Href, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

type ProductForm = {
  name: string;
  price: string;
  stock: string;
  description: string;
};

export default function EditProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { control, handleSubmit, reset } = useForm<ProductForm>({
    defaultValues: {
      name: "",
      price: "",
      stock: "",
      description: "",
    },
  });

  const [image, setImage] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load the existing product and pre-fill the form
  useEffect(() => {
    async function loadProduct() {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        Alert.alert("Error", "Could not load this product.");
        router.back();
        return;
      }

      reset({
        name: data.name,
        price: String(data.price),
        stock: String(data.stock),
        description: data.description || "",
      });

      setHidden(data.hidden ?? false);

      if (data.image_url) {
        setImage(data.image_url);
        setExistingImageUrl(data.image_url);
      }

      setLoading(false);
    }

    if (id) {
      loadProduct();
    }
  }, [id, reset]);

  // Upload a new image to Supabase Storage (same logic as add-product)
  async function uploadImage() {
    if (!image) {
      return null;
    }

    const file = new File(image);
    const arrayBuffer = await file.arrayBuffer();
    const fileName = `${Date.now()}.jpg`;

    const { data, error } = await supabase.storage
      .from("product-images")
      .upload(fileName, arrayBuffer, {
        contentType: "image/jpeg",
      });

    if (error) throw error;

    return supabase.storage.from("product-images").getPublicUrl(data.path).data
      .publicUrl;
  }

  // Update the existing product in Supabase
  async function updateProduct(data: ProductForm) {
    if (!data.name.trim() || !data.price.trim() || !data.stock.trim()) {
      Alert.alert("Missing info", "Please enter a name, price and stock.");
      return;
    }

    setSaving(true);

    let imageUrl = existingImageUrl;

    // Only upload if the user picked a new local image
    if (image && image !== existingImageUrl) {
      try {
        imageUrl = await uploadImage();
      } catch (error) {
        console.error("Product image upload failed:", error);
        Alert.alert(
          "Couldn't upload your photo",
          getUserFriendlyErrorMessage(
            error,
            "Check your connection and try again."
          )
        );
        setSaving(false);
        return;
      }
    }

    const { error } = await supabase
      .from("products")
      .update({
        name: data.name.trim(),
        price: Number(data.price),
        stock: Number(data.stock),
        description: data.description,
        image_url: imageUrl,
        hidden: hidden,
      })
      .eq("id", id);

    setSaving(false);

    if (error) {
      console.error("Product update failed:", error);
      Alert.alert(
        "Couldn't save your product",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    Alert.alert("Success", "Product updated!");
    router.replace(`/product-details/${id}` as Href);
  }

  async function selectImage() {
    Alert.alert("Upload Product Image", "Choose where to get your image.", [
      { text: "Take Photo", onPress: openCamera },
      { text: "Choose from Gallery", onPress: openGallery },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function openGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission Needed",
        "Please allow VendorBoost to access your photos."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  }

  async function openCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission Needed",
        "Please allow VendorBoost to access your camera."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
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
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit product</Text>
        </View>

        {/* Image picker — same style as add-product */}
        <Pressable style={styles.photoBox} onPress={selectImage}>
          {image ? (
            <Image source={{ uri: image }} style={styles.photoPreview} />
          ) : (
            <>
              <Feather name="camera" size={32} color={colors.primaryPressed} />
              <Text style={styles.photoTitle}>Take a photo</Text>
              <Text style={styles.photoHint}>or choose from your gallery</Text>
            </>
          )}
        </Pressable>

        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextField
              label="Product name"
              placeholder="e.g. Ankara fabric"
              value={field.value}
              onChangeText={field.onChange}
            />
          )}
        />

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Controller
              control={control}
              name="price"
              render={({ field }) => (
                <TextField
                  label="Price (₦)"
                  placeholder="12000"
                  keyboardType="numeric"
                  value={field.value}
                  onChangeText={field.onChange}
                />
              )}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Controller
              control={control}
              name="stock"
              render={({ field }) => (
                <TextField
                  label="In stock"
                  placeholder="10"
                  keyboardType="numeric"
                  value={field.value}
                  onChangeText={field.onChange}
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <TextField
              label="Description (optional)"
              placeholder="Tell customers about this product"
              value={field.value}
              onChangeText={field.onChange}
              multiline
            />
          )}
        />

        <View style={styles.toggleCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>Hide from store</Text>
            <Text style={styles.toggleHint}>
              Customers won't see this product
            </Text>
          </View>
          <Switch
            value={hidden}
            onValueChange={setHidden}
            trackColor={{ true: colors.primary, false: colors.neutralBg }}
          />
        </View>

        <Button
          title="Update product"
          loading={saving}
          onPress={() => handleSubmit(updateProduct)()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 32,
    backgroundColor: colors.background,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    height: 44,
  },

  backButton: {
    position: "absolute",
    left: 0,
    width: 44,
    height: 44,
    justifyContent: "center",
    zIndex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
  },

  photoBox: {
    height: 190,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: "dashed",
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    overflow: "hidden",
  },

  photoPreview: {
    width: "100%",
    height: "100%",
  },

  photoTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.primaryPressed,
    marginTop: 8,
  },

  photoHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },

  row: {
    flexDirection: "row",
    gap: 10,
  },

  toggleCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 14,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  toggleTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },

  toggleHint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
