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

export default function ChangePasswordScreen() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  async function updatePassword() {
    // 1. Check the password on the PHONE before contacting the server.
    //    ("Validate early" — the server would reject it too, but why wait?)
    if (newPassword.length < 6) {
      Alert.alert(
        "Password too short",
        "Your password must be at least 6 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Passwords don't match",
        "Please make sure both passwords are the same."
      );
      return;
    }

    setSaving(true);

    // 2. Ask Supabase to change it. The password lives in the AUTH system,
    //    not in our profiles table — that's why this is a different method.
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setSaving(false);

    if (error) {
      console.error("Password update failed:", error);
      Alert.alert(
        "Couldn't update your password",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    // 3. All good. Head back to the Profile screen.
    Alert.alert(
      "Password Updated",
      "Your password has been changed. Use the new one from now on."
    );
    router.back();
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
          <Text style={styles.headerTitle}>Change Password</Text>
        </View>

        <Text style={styles.headerSubtitle}>
          Choose a new password for your account.
        </Text>

        <Text style={styles.fieldLabel}>New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="At least 6 characters"
            placeholderTextColor="#6B7280"
            secureTextEntry={!showNew}
            value={newPassword}
            onChangeText={setNewPassword}
            autoCapitalize="none"
          />
          <Pressable onPress={() => setShowNew(!showNew)}>
            <Feather
              name={showNew ? "eye" : "eye-off"}
              size={22}
              color="gray"
            />
          </Pressable>
        </View>

        <Text style={styles.fieldLabel}>Confirm New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Type the same password again"
            placeholderTextColor="#6B7280"
            secureTextEntry={!showConfirm}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoCapitalize="none"
          />
          <Pressable onPress={() => setShowConfirm(!showConfirm)}>
            <Feather
              name={showConfirm ? "eye" : "eye-off"}
              size={22}
              color="gray"
            />
          </Pressable>
        </View>

        <Pressable
          style={[styles.button, saving && styles.buttonDisabled]}
          onPress={updatePassword}
          disabled={saving}
        >
          <Feather name="lock" size={18} color="white" />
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

  headerSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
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

  passwordInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
  },

  button: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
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