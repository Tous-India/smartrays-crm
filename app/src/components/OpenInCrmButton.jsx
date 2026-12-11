import { Linking } from "react-native";
import Button from "./Button";
import { crmUrl } from "../utils/crmLink";
import { t } from "../i18n";

/**
 * "Open in CRM" (2026-12-11, app B3) — the same secondary button the admin's
 * Home has under the live map (B1): opens a page of the web CRM in the
 * browser, for work that does not fit a phone. Hidden when the build has no
 * WEB_APP_URL. `title` replaces the words when the button says what opens.
 */
function OpenInCrmButton({ path, title, style, testID = "open-in-crm" }) {
  const url = crmUrl(path);
  if (!url) return null;

  return (
    <Button
      title={title || t("Open in CRM")}
      icon="open-outline"
      variant="secondary"
      onPress={() => Linking.openURL(url).catch(() => {})}
      style={style}
      testID={testID}
    />
  );
}

export default OpenInCrmButton;
