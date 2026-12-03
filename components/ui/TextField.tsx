import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { colors, radius } from "../../lib/theme";

// TextInputProps is every normal TextInput prop (value, onChangeText,
// placeholder, keyboardType, ...). The "&" adds our own two props on top.
type TextFieldProps = TextInputProps & {
  label: string;
  password?: boolean;
};

// "...inputProps" collects every other prop the screen passed in,
// so we can hand them straight to the TextInput below.
export default function TextField({
  label,
  password = false,
  ...inputProps
}: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>

      <View style={[styles.inputRow, focused && styles.inputRowFocused]}>
        <TextInput
          style={[styles.input, inputProps.multiline && styles.inputMultiline]}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={password && !visible}
          {...inputProps}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />

        {password && (
          <Pressable onPress={() => setVisible(!visible)} hitSlop={10}>
            <Feather
              name={visible ? "eye" : "eye-off"}
              size={22}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 18,
  },

  label: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.neutralText,
    marginBottom: 6,
  },

  inputRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.input,
    paddingHorizontal: 14,
  },

  inputRowFocused: {
    borderColor: colors.primary,
  },

  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },

  inputMultiline: {
    minHeight: 90,
    textAlignVertical: "top",
  },
});
