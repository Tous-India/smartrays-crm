import { StyleSheet, View } from "react-native";
import ErrorBanner from "./ErrorBanner";
import Button from "./Button";
import { spacing } from "../theme";
import { t } from "../i18n";

/**
 * Something failed to load (2026-12-11, redesign B1): the server's own
 * message, verbatim, and a full-width "Try again" button (48dp+, not a small
 * link) when the caller can retry.
 */
function ErrorState({ message, onRetry, testID = "error-state", messageTestID, retryTestID }) {
  return (
    <View style={styles.block} testID={testID}>
      <ErrorBanner message={message} testID={messageTestID || `${testID}-message`} />
      {onRetry ? <Button title={t("Try again")} icon="refresh" variant="secondary" onPress={onRetry} testID={retryTestID || `${testID}-retry`} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: spacing.lg },
});

export default ErrorState;
