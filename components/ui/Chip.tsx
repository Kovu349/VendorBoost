import { Pressable, StyleSheet, Text } from "react-native";
import { colors, radius } from "../../lib/theme";

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

// A small tappable pill. Green when selected, white when not.
export default function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
    >
      <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },

  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  text: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.neutralText,
  },

  textSelected: {
    color: "white",
  },
});
