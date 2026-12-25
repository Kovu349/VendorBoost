import { colors } from "../../lib/theme";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

type SettingsRowProps = {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  danger?: boolean;
};

export default function SettingsRow({
  icon,
  label,
  value,
  onPress,
  showChevron = true,
  danger = false,
}: SettingsRowProps) {
  const content = (
    <View style={styles.row}>
      <View style={[styles.iconWrap, danger && styles.iconWrapDanger]}>
        <Feather
          name={icon}
          size={18}
          color={danger ? "#DC2626" : colors.primary}
        />
      </View>

      <Text style={[styles.label, danger && styles.labelDanger]}>{label}</Text>

      <View style={styles.right}>
        {value ? <Text style={styles.value}>{value}</Text> : null}
        {showChevron && onPress ? (
          <Feather name="chevron-right" size={18} color="#9CA3AF" />
        ) : null}
      </View>
    </View>
  );

  if (!onPress) {
    return <View style={styles.container}>{content}</View>;
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={onPress}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },

  pressed: {
    backgroundColor: "#F9FAFB",
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
  },

  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#EAF7EA",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  iconWrapDanger: {
    backgroundColor: "#FEE2E2",
  },

  label: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    fontWeight: "500",
  },

  labelDanger: {
    color: "#DC2626",
  },

  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "45%",
  },

  value: {
    fontSize: 14,
    color: "#6B7280",
  },
});
