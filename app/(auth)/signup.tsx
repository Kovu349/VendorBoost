import Button from "@/components/ui/Button";
import StepBar from "@/components/ui/StepBar";
import TextField from "@/components/ui/TextField";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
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
  View,
} from "react-native";

export default function SignupScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function signUp() {
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      Alert.alert("Missing info", "Please enter your email and password.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Password too short", "Use at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
      });

      if (error) {
        console.error("Signup failed:", error);
        Alert.alert(
          "Couldn't create your account",
          getUserFriendlyErrorMessage(
            error,
            "Check your details and connection, then try again."
          )
        );
        return;
      }

      if (!data.user) {
        Alert.alert("Signup failed", "No user was created.");
        return;
      }

      if (!data.session) {
        Alert.alert(
          "Check your email",
          "Your account was created. Confirm your email, then log in to continue.",
          [{ text: "OK", onPress: () => router.replace("/(auth)/login") }],
        );
        return;
      }

      router.replace("/business-setup");
    } catch (error) {
      console.error("Signup request failed:", error);
      Alert.alert(
        "Couldn't create your account",
        getUserFriendlyErrorMessage(
          error,
          "Please check your connection and try again."
        )
      );
    } finally {
      setLoading(false);
    }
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
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color={colors.text} />
          </Pressable>

          <View style={{ flex: 1 }}>
            <StepBar step={1} />
          </View>
        </View>

        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Step 1 of 3</Text>

        <TextField
          label="Email"
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <TextField
          label="Password"
          placeholder="Choose a password"
          value={password}
          onChangeText={setPassword}
          password
        />

        <Text style={styles.hint}>At least 6 characters.</Text>

        <Button title="Continue" onPress={signUp} loading={loading} />

        <Pressable onPress={() => router.replace("/login")}>
          <Text style={styles.bottomText}>
            Already have an account?{" "}
            <Text style={styles.link}>Log in</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 32,
  },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },

  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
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
    marginBottom: 28,
  },

  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: -10,
    marginBottom: 24,
  },

  bottomText: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 15,
    color: colors.textSecondary,
  },

  link: {
    color: colors.primary,
    fontWeight: "500",
  },
});
