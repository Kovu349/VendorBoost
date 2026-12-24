import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { Feather } from "@expo/vector-icons";
import * as Linking from "expo-linking";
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
  View,
} from "react-native";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  async function sendResetEmail() {
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      Alert.alert("Missing info", "Please enter your email.");
      return;
    }

    setSending(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      normalizedEmail,
      {
        // Opens the app (or website) on the reset-password screen.
        redirectTo: Linking.createURL("/reset-password"),
      }
    );

    setSending(false);

    if (error) {
      Alert.alert(
        "Couldn't send the reset link",
        getUserFriendlyErrorMessage(error, "Please try again.")
      );
      return;
    }

    Alert.alert(
      "Check your email",
      "We sent you a link to reset your password.",
      [{ text: "OK", onPress: () => router.back() }]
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
            <Feather name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Forgot password</Text>
        </View>

        <Text style={styles.subtitle}>
          Enter the email you use for VendorBoost and we&apos;ll send you a
          reset link.
        </Text>

        <TextField
          label="Email"
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Button
          title="Send reset link"
          onPress={sendResetEmail}
          loading={sending}
        />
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
    lineHeight: 22,
  },
});
