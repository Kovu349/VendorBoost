import Button from "@/components/ui/Button";
import PhotoEditor from "@/components/ui/PhotoEditor";
import TextField from "@/components/ui/TextField";
import { getCurrencySymbol } from "@/lib/countries";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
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

  const [images, setImages] = useState<string[]>([]);
  const [photoToEdit, setPhotoToEdit] = useState<string | null>(null);
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load the existing product and vendor currency, then pre-fill the form
  useEffect(() => {
    async function loadProduct() {
      const [productResult, userResult] = await Promise.all([
        supabase.from("products").select("*").eq("id", id).single(),
        supabase.auth.getUser(),
      ]);

      const { data, error } = productResult;
      if (error) {
        Alert.alert("Error", "Could not load this product.");
        router.back();
        return;
      }

      if (userResult.data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("currency_code")
          .eq("user_id", userResult.data.user.id)
          .maybeSingle();
        if (profile?.currency_code) {
          setCurrencyCode(profile.currency_code);
        }
      }

      reset({
        name: data.name,
        price: String(data.price),
        stock: String(data.stock),
        description: data.description || "",
      });

      setHidden(data.hidden ?? false);

      // Load image_urls if present, otherwise fall back to single image_url
      if (Array.isArray(data.image_urls) && data.image_urls.length > 0) {
        setImages(data.image_urls);
      } else if (data.image_url) {
        setImages([data.image_url]);
      }

      setLoading(false);
    }

    if (id) {
      loadProduct();
    }
  }, [id, reset]);

  // Upload a new local image to Supabase Storage (keep already-uploaded URLs as-is)
  async function uploadSingleImage(uri: string, index: number) {
    if (uri.startsWith("http://") || uri.startsWith("https://")) {
      return uri;
    }

    const file = new File(uri);
    const arrayBuffer = await file.arrayBuffer();
    const fileName = `${Date.now()}-${index}.jpg`;

    const { data, error } = await supabase.storage
      .from("product-images")
      .upload(fileName, arrayBuffer, {
        contentType: "image/jpeg",
      });

    if (error) throw error;

    return supabase.storage.from("product-images").getPublicUrl(data.path).data
      .publicUrl;
  }

  function removeImage(index: number) {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  function makeCover(index: number) {
    setImages((prev) => {
      const picked = prev[index];
      return [picked, ...prev.filter((_, i) => i !== index)];
    });
  }

  // Update the existing product in Supabase
  async function updateProduct(data: ProductForm) {
    if (!data.name.trim() || !data.price.trim() || !data.stock.trim()) {
      Alert.alert("Missing info", "Please enter a name, price and stock.");
      return;
    }

    const price = Number(data.price);
    const stock = Number(data.stock);

    if (!Number.isFinite(price) || price < 0) {
      Alert.alert("Invalid price", "Enter a price of 0 or more.");
      return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      Alert.alert("Invalid stock", "Enter a whole number of items (0 or more).");
      return;
    }

    setSaving(true);

    const imageUrls: string[] = [];
    try {
      for (let i = 0; i < images.length; i++) {
        imageUrls.push(await uploadSingleImage(images[i], i));
      }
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

    const { error } = await supabase
      .from("products")
      .update({
        name: data.name.trim(),
        price,
        stock,
        description: data.description,
        image_url: imageUrls[0] ?? null,
        image_urls: imageUrls,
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
    Alert.alert(
      "Add Product Image",
      "Choose how you'd like to add your photo.",
      [
        { text: "Take Photo", onPress: openCamera },
        { text: "Choose from Gallery", onPress: openGallery },
        { text: "Cancel", style: "cancel" },
      ]
    );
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

    // The picked photo opens in our own PhotoEditor (crop, zoom, rotate)
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });

    if (!result.canceled) {
      setPhotoToEdit(result.assets[0].uri);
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
      quality: 1,
    });

    if (!result.canceled) {
      setPhotoToEdit(result.assets[0].uri);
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

        {/* Image picker — same multi-photo style as add-product */}
        {images.length === 0 ? (
          <Pressable style={styles.photoBox} onPress={selectImage}>
            <Feather name="camera" size={32} color={colors.primaryPressed} />
            <Text style={styles.photoTitle}>Take a photo</Text>
            <Text style={styles.photoHint}>
              Add as many as you want · First photo is the cover
            </Text>
          </Pressable>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoList}
            style={styles.photoScroll}
          >
            {images.map((uri, index) => (
              <View key={`${uri}-${index}`} style={styles.thumbWrap}>
                <Pressable onPress={() => index > 0 && makeCover(index)}>
                  <Image source={{ uri }} style={styles.thumbImage} />
                </Pressable>
                <Pressable
                  style={styles.removePhotoBtn}
                  onPress={() => removeImage(index)}
                  hitSlop={8}
                >
                  <Feather name="x" size={14} color="white" />
                </Pressable>
                {index === 0 ? (
                  <View style={styles.coverBadge}>
                    <Text style={styles.coverBadgeText}>Cover</Text>
                  </View>
                ) : (
                  <Pressable
                    style={styles.makeCoverBadge}
                    onPress={() => makeCover(index)}
                  >
                    <Text style={styles.makeCoverText}>Set cover</Text>
                  </Pressable>
                )}
              </View>
            ))}

            <Pressable style={styles.addMoreTile} onPress={selectImage}>
              <Feather name="plus" size={24} color={colors.primaryPressed} />
              <Text style={styles.addMoreText}>Add photo</Text>
            </Pressable>
          </ScrollView>
        )}

        <View style={styles.photoTip}>
          <Feather name="sun" size={16} color={colors.primary} />
          <Text style={styles.photoTipText}>
            Use natural light and a plain background
          </Text>
        </View>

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
                  label={`Price (${getCurrencySymbol(currencyCode)})`}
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
              {"Customers won't see this product"}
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

      <PhotoEditor
        uri={photoToEdit}
        onDone={(editedUri) => {
          setImages((prev) => [...prev, editedUri]);
          setPhotoToEdit(null);
        }}
        onCancel={() => setPhotoToEdit(null)}
      />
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

  photoScroll: {
    marginBottom: 20,
  },

  photoList: {
    gap: 10,
    paddingRight: 4,
  },

  thumbWrap: {
    width: 112,
    height: 112,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.divider,
    position: "relative",
  },

  thumbImage: {
    width: 112,
    height: 112,
  },

  removePhotoBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
  },

  coverBadge: {
    position: "absolute",
    bottom: 6,
    left: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },

  coverBadgeText: {
    color: "white",
    fontSize: 11,
    fontWeight: "700",
  },

  makeCoverBadge: {
    position: "absolute",
    bottom: 6,
    left: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },

  makeCoverText: {
    color: "white",
    fontSize: 10,
    fontWeight: "600",
  },

  addMoreTile: {
    width: 112,
    height: 112,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: "dashed",
    borderRadius: radius.card,
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },

  addMoreText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.primaryPressed,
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

  photoTip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: -8,
    marginBottom: 20,
  },

  photoTipText: {
    fontSize: 13,
    color: colors.textSecondary,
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
