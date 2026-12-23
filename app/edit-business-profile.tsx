import Chip from "@/components/ui/Chip";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import PhotoEditor from "@/components/ui/PhotoEditor";
import { supabase } from "@/lib/supabase";
import { ContactPreference } from "@/lib/whatsapp";
import {
  WORLD_COUNTRIES,
  CountryCode,
  CurrencyOption,
  SUPPORTED_CURRENCIES,
  suggestCountry,
  getDialCode,
  getCountry,
  getCountryName,
  getCurrencyInfo,
  toInternationalPhone,
} from "@/lib/countries";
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
    Modal,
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
  const [originalName, setOriginalName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [category, setCategory] = useState("");
  const [countryCode, setCountryCode] = useState<CountryCode | null>(null);
  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [currencyCode, setCurrencyCode] = useState<string>("NGN");
  const [originalCurrency, setOriginalCurrency] = useState<string>("NGN");
  const [currencies, setCurrencies] = useState<CurrencyOption[]>(SUPPORTED_CURRENCIES);
  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const [contactPreference, setContactPreference] = useState<ContactPreference>("whatsapp");
  const [logo, setLogo] = useState<string | null>(null);
  const [logoToEdit, setLogoToEdit] = useState<string | null>(null);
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

      const [profileResult, currencyResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .single(),
        supabase
          .from("currencies")
          .select("code, name, symbol")
          .eq("is_active", true)
          .order("code"),
      ]);

      if (!currencyResult.error && currencyResult.data && currencyResult.data.length > 0) {
        setCurrencies(currencyResult.data as CurrencyOption[]);
      }

      const { data, error } = profileResult;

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
      setOriginalName(data.business_name || "");
      const storedPhone = data.phone || "";
      setCategory(data.category || "");
      setCurrencyCode(data.currency_code || "NGN");
      setOriginalCurrency(data.currency_code || "NGN");
      setContactPreference((data.contact_preference || "whatsapp") as ContactPreference);

      // Resolve the country first (saved country or device suggestion) before splitting phone
      const resolvedCountry = (data.country_code || (await suggestCountry(null))) as CountryCode;
      setCountryCode(resolvedCountry);

      // Split stored phone into dial code prefix + local digits for the uniform input
      const dialCode = getDialCode(resolvedCountry);
      if (dialCode && storedPhone.startsWith(dialCode)) {
        setPhoneLocal(storedPhone.slice(dialCode.length).trim());
      } else {
        setPhoneLocal(storedPhone);
      }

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

    // Product prices are plain numbers shown in the store's currency.
    // Changing currency would relabel them without converting them, so
    // block it while products exist.
    if (currencyCode !== originalCurrency) {
      const { count, error: countError } = await supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);

      if (countError) {
        Alert.alert(
          "Couldn't check your products",
          getUserFriendlyErrorMessage(
            countError,
            "Please check your connection and try again."
          )
        );
        setSaving(false);
        return;
      }

      const productCount = count ?? 0;
      if (productCount > 0) {
        Alert.alert(
          "Currency not changed",
          `You have ${productCount} product${productCount === 1 ? "" : "s"}. Changing the store currency would relabel their prices without converting them. Update the prices first, or keep the current currency.`
        );
        setSaving(false);
        return;
      }
    }

    let logoUrl: string | null = existingLogoUrl;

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
    } else if (!logo) {
      logoUrl = null;
    }

    // The store link (slug) is what customers already have saved or shared,
    // so only regenerate it when the store name actually changed.
    const nameChanged = businessName.trim() !== originalName;
    const slug = nameChanged ? generateSlug(businessName.trim()) : null;

    // Combine the country dial code with the local digits for storage
    const fullPhone = toInternationalPhone(phoneLocal, countryCode);

    // Update the text fields first
    const { error } = await supabase
      .from("profiles")
      .update({
        business_name: businessName.trim(),
        phone: fullPhone,
        category: category.trim(),
        country_code: countryCode ?? "NG",
        currency_code: currencyCode,
        contact_preference: contactPreference,
        ...(slug ? { slug } : {}),
      })
      .eq("user_id", user.id);

    if (error) {
      setSaving(false);
      Alert.alert("Save failed", `${error.message}\n\nCode: ${error.code ?? "none"}`);
      return;
    }

    // Always update logo_url in a separate call.
    const logoPayload: { logo_url: string | null } = { logo_url: null };
    logoPayload.logo_url = logoUrl;

    const { error: logoError } = await supabase
      .from("profiles")
      .update(logoPayload)
      .eq("user_id", user.id);

    setSaving(false);

    if (logoError) {
      Alert.alert("Save failed", `${logoError.message}\n\nCode: ${logoError.code ?? "none"}`);
      return;
    }

    Alert.alert("Saved", "Your business profile has been updated.");
    router.back();
  }

  async function pickLogo() {
    const options: { text: string; onPress?: () => void; style?: "cancel" | "destructive" }[] = [
      { text: "Take Photo", onPress: openCamera },
      { text: "Choose from Gallery", onPress: openGallery },
    ];

    // Only show "Remove photo" if there's currently an image
    if (logo) {
      options.push({ text: "Remove Photo", style: "destructive", onPress: removeLogo });
    }

    options.push({ text: "Cancel", style: "cancel" });

    Alert.alert("Store Logo", "You'll crop and adjust it on the next screen. If your camera shows 'Use Photo', tap it to continue.", options);
  }

  function removeLogo() {
    setLogo(null);
    setExistingLogoUrl(null);
  }

  async function openGallery() {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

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
        <View style={styles.phoneRow}>
          {countryCode ? (
            <View style={styles.phonePrefixWrap}>
              <Text style={styles.phoneCountryCode}>{countryCode}</Text>
              <Text style={styles.phoneDialCode}>{getDialCode(countryCode)}</Text>
            </View>
          ) : null}
          <TextInput
            placeholder="803 412 8890"
            placeholderTextColor="#6B7280"
            value={phoneLocal}
            onChangeText={setPhoneLocal}
            keyboardType="phone-pad"
            style={styles.phoneInput}
          />
        </View>

        <Text style={styles.fieldLabel}>Store Category</Text>
        <Pressable
          style={styles.countryChip}
          onPress={() => setCategoryModalVisible(true)}
        >
          <Text style={styles.countryChipText}>
            {category || "Select category"}
          </Text>
          <Feather name="chevron-down" size={16} color="#9CA3AF" />
        </Pressable>
        <Text style={styles.hint}>
          {"Choose what your store sells. This shows on your storefront."}
        </Text>

        <Text style={styles.fieldLabel}>Business Country</Text>
        <Pressable
          style={styles.countryChip}
          onPress={() => setCountryModalVisible(true)}
        >
          <Text style={styles.countryChipText}>
            {countryCode
              ? `${getCountry(countryCode).flag}  ${getCountryName(countryCode)}`
              : "Select country"}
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
        <View style={styles.contactChipRow}>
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
          {"Used for the Message / Contact button on orders and your store."}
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
                        <Feather name="check" size={18} color="forestgreen" />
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
                      setCountryCode(country.code);
                      setCountryModalVisible(false);
                      setCountrySearch("");
                      // Re-parse phone local part for the new dial code
                      const dc = getDialCode(country.code);
                      if (dc && phoneLocal.startsWith(dc)) {
                        setPhoneLocal(phoneLocal.slice(dc.length));
                      }
                    }}
                  >
                    <Text style={styles.modalRowFlag}>{country.flag}</Text>
                    <Text style={styles.modalRowName}>{country.name}</Text>
                    {countryCode === country.code && (
                      <Feather name="check" size={18} color="forestgreen" />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Category dropdown modal */}
        <Modal
          visible={categoryModalVisible}
          transparent
          onRequestClose={() => setCategoryModalVisible(false)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setCategoryModalVisible(false)}
          >
            <Pressable style={styles.modalSheet} onPress={() => {}}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Category</Text>
                <Pressable
                  style={styles.modalClose}
                  onPress={() => setCategoryModalVisible(false)}
                >
                  <Feather name="x" size={20} color="#6B7280" />
                </Pressable>
              </View>
              <ScrollView
                style={styles.modalList}
                contentContainerStyle={styles.modalListContent}
              >
                {[
                  "Fashion",
                  "Food",
                  "Beauty",
                  "Electronics",
                  "Home",
                  "Other",
                ].map((item) => (
                  <Pressable
                    key={item}
                    style={[
                      styles.modalRow,
                      category === item && styles.modalRowSelected,
                    ]}
                    onPress={() => {
                      setCategory(item);
                      setCategoryModalVisible(false);
                    }}
                  >
                    <Text style={styles.modalRowName}>{item}</Text>
                    {category === item && (
                      <Feather name="check" size={18} color="forestgreen" />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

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
          This is the email you log in with. It can&apos;t be changed from this screen.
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

  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
    backgroundColor: "#fff",
    marginBottom: 18,
  },

  phonePrefixWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingRight: 12,
    marginRight: 12,
    borderRightWidth: 1,
    borderRightColor: "#E5E7EB",
  },

  phoneCountryCode: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
    letterSpacing: 0.4,
  },

  phoneDialCode: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },

  phoneInput: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    paddingVertical: 12,
  },

  currencySymbolBadge: {
    fontSize: 18,
    fontWeight: "700",
    color: "forestgreen",
    width: 30,
    textAlign: "center",
    marginRight: 12,
  },

  currencySubName: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 1,
  },

  contactChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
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
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },

  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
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
    color: "#6B7280",
    marginTop: -10,
    marginBottom: 24,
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
