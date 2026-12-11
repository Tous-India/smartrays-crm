import { StyleSheet } from "react-native";
import Button from "../../../components/Button";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";

/**
 * "Assign a site visit" (2026-12-11, app parity B2) — only for whoever the
 * server lets assign one (services.create, the web's rule). `params` go to
 * AssignVisitScreen: a customer or lead already chosen, or none.
 */
function AssignVisitButton({ navigation, params, testID = "assign-visit" }) {
  const { permissions } = useMyPermissions();
  if (!can(permissions, "services", "create")) return null;

  return (
    <Button
      title={t("Assign a site visit")}
      icon="navigate-outline"
      variant="secondary"
      onPress={() => navigation.navigate(SCREENS.ASSIGN_VISIT, params)}
      style={styles.button}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  button: { marginBottom: spacing.md },
});

export default AssignVisitButton;
