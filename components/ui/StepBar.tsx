import { StyleSheet, View } from "react-native";
import { colors } from "../../lib/theme";

type StepBarProps = {
  step: number; // 1, 2 or 3
};

// A 3-piece progress bar. Pieces up to the current step are green.
export default function StepBar({ step }: StepBarProps) {
  return (
    <View style={styles.row}>
      {[1, 2, 3].map((n) => (
        <View
          key={n}
          style={[styles.piece, n <= step && styles.pieceDone]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
  },

  piece: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },

  pieceDone: {
    backgroundColor: colors.primary,
  },
});
