import { Linking } from "react-native";
import Button from "../../../components/Button";
import { crmUrl } from "../crmLink";
import { t } from "../../../i18n";

/**
 * A secondary button that opens a page of the web CRM in the phone's browser
 * (2026-12-11, app parity B4) — for the work that needs the bigger screen.
 * `title` defaults to "Open in CRM". Hidden when the build knows no web address.
 */
function OpenInCrmButton({ path, title, style, testID }) {
  const url = crmUrl(path);
  if (!url) return null;

  return <Button title={title || t("Open in CRM")} icon="open-outline" variant="secondary" onPress={() => Linking.openURL(url)} style={style} testID={testID} />;
}

export default OpenInCrmButton;
