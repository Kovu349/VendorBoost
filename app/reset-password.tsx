import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function ResetPasswordScreen() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  async function savePassword() {
    if (password.length < 6) {
      Alert.alert("Password too short", "Use at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Passwords don't match", "Please make sure both are the same.");
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      Alert.alert(
        "Couldn't update your password",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    Alert.alert(
      "Password updated",
      "You can now log in with your new password.",
      [{ text: "OK", onPress: () => router.replace("/(auth)/login") }]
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
            <Feather name="arrow-left" size={24} color="#111827" />
          </Pressable>
          <Text style={styles.headerTitle}>Reset password</Text>
        </View>

        <Text style={styles.subtitle}>Choose a new password for your account.</Text>

        <Text style={styles.fieldLabel}>New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            placeholder="At least 6 characters"
            placeholderTextColor="#6B7280"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            style={styles.input}
          />
          <Pressable onPress={() => setShowPassword(!showPassword)}>
            <Feather
              name={showPassword ? "eye" : "eye-off"}
              size={22}
              color="gray"
            />
          </Pressable>
        </View>

        <Text style={styles.fieldLabel}>Confirm New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            placeholder="Type the same password again"
            placeholderTextColor="#6B7280"
            secureTextEntry={!showPassword}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        <Pressable
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={savePassword}
          disabled={saving}
        >
          <Text style={styles.buttonText}>
            {saving ? "Updating..." : "Update Password"}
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
    paddingTop: 16,
    backgroundColor: "#F8FAF8",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  backButton: {
    position: "absolute",
    left: 0,
    zIndex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },

  subtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 12,
    marginBottom: 28,
  },

  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 18,
    backgroundColor: "#fff",
  },

  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
  },

  button: {
    backgroundColor: colors.primary,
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
