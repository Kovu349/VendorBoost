import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import PhotoEditor from "@/components/ui/PhotoEditor";
import StepBar from "@/components/ui/StepBar";
import TextField from "@/components/ui/TextField";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { ContactPreference } from "@/lib/whatsapp";
import {
  WORLD_COUNTRIES,
  CountryCode,
  CurrencyOption,
  SUPPORTED_CURRENCIES,
  getDialCode,
  getCountry,
  getCountryName,
  getCurrencyInfo,
  suggestCountry,
  toInternationalPhone,
  fromInternationalPhone,
} from "@/lib/countries";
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
  const [phoneLocal, setPhoneLocal] = useState("");
  const [category, setCategory] = useState("");
  const [countryCode, setCountryCode] = useState<CountryCode>("NG");
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [currencyCode, setCurrencyCode] = useState<string>("NGN");
  const [currencies, setCurrencies] = useState<CurrencyOption[]>(SUPPORTED_CURRENCIES);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const [contactPreference, setContactPreference] = useState<ContactPreference>("whatsapp");
  const [logo, setLogo] = useState<string | null>(null);
  const [logoToEdit, setLogoToEdit] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function initDefaults() {
      const [suggested, currencyResult] = await Promise.all([
        suggestCountry(null),
        supabase
          .from("currencies")
          .select("code, name, symbol")
          .eq("is_active", true)
          .order("code"),
      ]);
      setCountryCode(suggested);
      if (!currencyResult.error && currencyResult.data && currencyResult.data.length > 0) {
        setCurrencies(currencyResult.data as CurrencyOption[]);
      }
    }
    initDefaults();
  }, []);

  async function finishSetup() {
    if (!businessName.trim()) {
      Alert.alert("Missing info", "Please enter your store name.");
      return;
    }

    if (!phoneLocal.trim()) {
      Alert.alert("Missing info", "Please enter your phone number.");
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

    // Combine the country dial code with the local digits
    const fullPhone = toInternationalPhone(phoneLocal, countryCode);

    const { error } = await supabase.from("profiles").insert({
      user_id: user.id,
      business_name: businessName.trim(),
      phone: fullPhone,
      category: category.trim(),
      country_code: countryCode,
      currency_code: currencyCode,
      contact_preference: contactPreference,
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
    Alert.alert("Store Logo", "You'll crop and adjust it on the next screen. If your camera shows 'Use Photo', tap it to continue.", [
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

    // The picked photo opens in our own PhotoEditor (crop, zoom, rotate)
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });

    if (!result.canceled) {
      setLogoToEdit(result.assets[0].uri);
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
      quality: 1,
    });

    if (!result.canceled) {
      setLogoToEdit(result.assets[0].uri);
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

        <Text style={styles.fieldLabel}>Phone Number</Text>
        <View style={styles.phoneRow}>
          <View style={styles.phonePrefixWrap}>
            <Text style={styles.phoneCountryCode}>{countryCode}</Text>
            <Text style={styles.phoneDialCode}>{getDialCode(countryCode)}</Text>
          </View>
          <TextInput
            placeholder="801 234 5678"
            placeholderTextColor={colors.textSecondary}
            value={phoneLocal}
            onChangeText={setPhoneLocal}
            keyboardType="phone-pad"
            style={styles.phoneInput}
          />
        </View>
        <Text style={styles.fieldLabel}>Business Country</Text>
        <Pressable
          style={styles.countryChip}
          onPress={() => setCountryModalVisible(true)}
        >
          <Text style={styles.countryChipText}>
            {getCountry(countryCode).flag}  {getCountryName(countryCode)}
          </Text>
          <Feather name="chevron-down" size={16} color="#9CA3AF" />
        </Pressable>
        <Text style={styles.hint}>
          {"This sets your store's country. It can be changed later."}
        </Text>

        <Text style={styles.fieldLabel}>Store Currency</Text>
        <Pressable
          style={styles.countryChip}
          onPress={() => setCurrencyModalVisible(true)}
        >
          <Text style={styles.countryChipText}>
            {`${getCurrencyInfo(currencyCode, currencies).symbol}  ${currencyCode} — ${getCurrencyInfo(currencyCode, currencies).name}`}
          </Text>
          <Feather name="chevron-down" size={16} color="#9CA3AF" />
        </Pressable>
        <Text style={styles.hint}>
          {"Currency used for your product prices and orders."}
        </Text>

        <Text style={styles.fieldLabel}>Preferred Contact Method</Text>
        <View style={styles.chipRow}>
          {[
            { value: "whatsapp" as ContactPreference, label: "WhatsApp" },
            { value: "sms" as ContactPreference, label: "SMS / Text" },
            { value: "call" as ContactPreference, label: "Phone Call" },
            { value: "messenger" as ContactPreference, label: "Messenger" },
            { value: "telegram" as ContactPreference, label: "Telegram" },
            { value: "twitter" as ContactPreference, label: "Twitter/X" },
            { value: "email" as ContactPreference, label: "Email" },
          ].map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={contactPreference === option.value}
              onPress={() => setContactPreference(option.value)}
            />
          ))}
        </View>
        <Text style={styles.hint}>
          {"How customers and orders reach you (WhatsApp, SMS, Call, Messenger, Telegram, Email)."}
        </Text>

        {/* Currency dropdown modal */}
        <Modal
          visible={currencyModalVisible}
          transparent
          onRequestClose={() => setCurrencyModalVisible(false)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setCurrencyModalVisible(false)}
          >
            <Pressable style={styles.modalSheet} onPress={() => {}}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Currency</Text>
                <Pressable
                  style={styles.modalClose}
                  onPress={() => setCurrencyModalVisible(false)}
                >
                  <Feather name="x" size={20} color="#6B7280" />
                </Pressable>
              </View>
              <View style={styles.modalSearchWrap}>
                <Feather name="search" size={16} color="#9CA3AF" />
                <TextInput
                  placeholder="Search currency (e.g. USD, Naira, Euro)"
                  placeholderTextColor="#9CA3AF"
                  value={currencySearch}
                  onChangeText={setCurrencySearch}
                  style={styles.modalSearchInput}
                />
              </View>
              <ScrollView
                style={styles.modalList}
                contentContainerStyle={styles.modalListContent}
              >
                {currencies
                  .filter((curr) => {
                    const q = currencySearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      curr.code.toLowerCase().includes(q) ||
                      curr.name.toLowerCase().includes(q)
                    );
                  })
                  .map((curr) => (
                    <Pressable
                      key={curr.code}
                      style={[
                        styles.modalRow,
                        currencyCode === curr.code && styles.modalRowSelected,
                      ]}
                      onPress={() => {
                        setCurrencyCode(curr.code);
                        setCurrencyModalVisible(false);
                        setCurrencySearch("");
                      }}
                    >
                      <Text style={styles.currencySymbolBadge}>{curr.symbol}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.modalRowName}>{curr.code}</Text>
                        <Text style={styles.currencySubName}>{curr.name}</Text>
                      </View>
                      {currencyCode === curr.code && (
                        <Feather name="check" size={18} color={colors.primary} />
                      )}
                    </Pressable>
                  ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Country dropdown modal */}
        <Modal
          visible={countryModalVisible}
          transparent
          onRequestClose={() => setCountryModalVisible(false)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setCountryModalVisible(false)}
          >
            <Pressable style={styles.modalSheet} onPress={() => {}}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Country</Text>
                <Pressable
                  style={styles.modalClose}
                  onPress={() => setCountryModalVisible(false)}
                >
                  <Feather name="x" size={20} color="#6B7280" />
                </Pressable>
              </View>
              <View style={styles.modalSearchWrap}>
                <Feather name="search" size={16} color="#9CA3AF" />
                <TextInput
                  placeholder="Search country..."
                  placeholderTextColor="#9CA3AF"
                  value={countrySearch}
                  onChangeText={setCountrySearch}
                  style={styles.modalSearchInput}
                />
              </View>
              <ScrollView
                style={styles.modalList}
                contentContainerStyle={styles.modalListContent}
              >
                {WORLD_COUNTRIES.filter((c) =>
                  c.name.toLowerCase().includes(countrySearch.trim().toLowerCase())
                ).map((country) => (
                  <Pressable
                    key={country.code}
                    style={[
                      styles.modalRow,
                      countryCode === country.code && styles.modalRowSelected,
                    ]}
                    onPress={() => {
                      // Keep the local digits when switching country;
                      // only the dial-code prefix changes.
                      setPhoneLocal((current) =>
                        fromInternationalPhone(current, countryCode)
                      );
                      setCountryCode(country.code);
                      setCountryModalVisible(false);
                      setCountrySearch("");
                    }}
                  >
                    <Text style={styles.modalRowFlag}>{country.flag}</Text>
                    <Text style={styles.modalRowName}>{country.name}</Text>
                    {countryCode === country.code && (
                      <Feather name="check" size={18} color={colors.primary} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        <Button title="Create my store" onPress={finishSetup} loading={loading} />
      </ScrollView>

      <PhotoEditor
        kind="logo"
        uri={logoToEdit}
        onDone={(editedUri) => {
          setLogo(editedUri);
          setLogoToEdit(null);
        }}
        onCancel={() => setLogoToEdit(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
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

  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
    backgroundColor: colors.surface,
    marginBottom: 18,
  },

  phonePrefixWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingRight: 12,
    marginRight: 12,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },

  phoneCountryCode: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
    letterSpacing: 0.4,
  },

  phoneDialCode: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.neutralText,
  },

  phoneInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 12,
  },

  currencySymbolBadge: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.primary,
    width: 30,
    textAlign: "center",
    marginRight: 12,
  },

  currencySubName: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },

  modalSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F9FAFB",
  },

  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },

  countryChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    marginBottom: 18,
  },

  countryChipText: {
    fontSize: 16,
    color: "#374151",
  },

  // Country dropdown modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },

  modalSheet: {
    backgroundColor: "#fff",
    borderRadius: 16,
    width: "90%",
    maxHeight: "75%",
    overflow: "hidden",
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },

  modalClose: {
    padding: 4,
  },

  modalList: {
    maxHeight: 400,
  },

  modalListContent: {
    paddingVertical: 8,
  },

  modalRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  modalRowSelected: {
    backgroundColor: "#EAF7EA",
  },

  modalRowFlag: {
    fontSize: 20,
    marginRight: 12,
    width: 30,
    textAlign: "center",
  },

  modalRowName: {
    fontSize: 16,
    color: "#111827",
    flex: 1,
  },

  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: -10,
    marginBottom: 24,
  },
});
