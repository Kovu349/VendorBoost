import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { getUserFriendlyErrorMessage } from "@/lib/errorMessages";
import { useRouter } from "expo-router";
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
} from "react-native";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  async function login() {
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      Alert.alert("Missing info", "Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        console.error("Login failed:", error);
        Alert.alert(
          "Couldn't sign in",
          getUserFriendlyErrorMessage(
            error,
            "Check your email and password, then try again."
          )
        );
        return;
      }

      // A vendor without a business profile still needs to finish setup.
      const userId = data.user?.id;

      if (userId) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("user_id", userId)
          .maybeSingle();

        if (!profileError) {
          router.replace(profile ? "/(tabs)" : "/business-setup");
          return;
        }

        console.error("Profile check failed:", profileError);
      }

      router.replace("/(tabs)");
    } catch (error) {
      console.error("Login request failed:", error);
      Alert.alert(
        "Couldn't sign in",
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
        <Image
          source={require("../../assets/images/Vendorboost-mark.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Log in to continue managing your store.
        </Text>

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
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          password
        />

        <Button title="Log in" icon="log-in" onPress={login} loading={loading} />

        <Pressable onPress={() => router.push("/(auth)/forgot-password")}>
          <Text style={styles.forgotText}>Forgot password?</Text>
        </Pressable>

        <Pressable onPress={() => router.replace("/signup")}>
          <Text style={styles.bottomText}>
            Don&apos;t have an account?{" "}
            <Text style={styles.link}>Create one</Text>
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
    paddingTop: 16,
    paddingBottom: 32,
  },

  logo: {
    width: 40,
    height: 52,
    alignSelf: "center",
    marginBottom: 16,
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

  forgotText: {
    textAlign: "center",
    marginTop: 14,
    fontSize: 14,
    fontWeight: "500",
    color: colors.primary,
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
