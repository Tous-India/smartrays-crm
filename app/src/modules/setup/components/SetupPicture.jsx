import { StyleSheet, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors } from "../../../theme";

/**
 * The picture for a setup item (2026-12-08): the thing itself (camera,
 * location pin, bell, battery) in a big coloured circle, with a green tick
 * or a red cross on its corner once its state is known — readable without
 * the words.
 */
function SetupPicture({ icon, color, ok, size = 140 }) {
  const badge = ok === true ? { name: "checkmark-circle", color: "#1d8343" } : ok === false ? { name: "close-circle", color: colors.danger } : null;

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Ionicons name={icon} size={size * 0.55} color={colors.textOnBrand} />
      {badge ? (
        <View style={[styles.badge, { right: size * 0.02, bottom: size * 0.02 }]}>
          <Ionicons name={badge.name} size={size * 0.36} color={badge.color} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", backgroundColor: "#ffffff", borderRadius: 999 },
});

export default SetupPicture;
