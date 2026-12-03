import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../../lib/theme";

type StatusBadgeProps = {
  label: string;
  tone?: "warning" | "success" | "danger" | "neutral";
};

// Each tone has a light background color and a darker text color.
const toneColors = {
  warning: { background: colors.warningBg, text: colors.warningText },
  success: { background: colors.successBg, text: colors.successText },
  danger: { background: colors.dangerBg, text: colors.dangerText },
  neutral: { background: colors.neutralBg, text: colors.neutralText },
};

export default function StatusBadge({ label, tone = "neutral" }: StatusBadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: toneColors[tone].background }]}>
      <Text style={[styles.text, { color: toneColors[tone].text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    alignSelf: "flex-start",
  },

  text: {
    fontSize: 12,
    fontWeight: "bold",
  },
});
