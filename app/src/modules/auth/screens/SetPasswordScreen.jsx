import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Screen from "../../../components/Screen";
import BrandHeader from "../../../components/BrandHeader";
import PasswordField from "../../../components/PasswordField";
import Button from "../../../components/Button";
import FormSection from "../../../components/FormSection";
import ErrorBanner from "../../../components/ErrorBanner";
import LinkText from "../../../components/LinkText";
import { setOwnPassword, signOut } from "../session.service";
import { validateNewPasswordForm } from "../../../utils/validation.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";

/**
 * First sign-in (owner, 2026-12-15): an account the office created, or whose
 * password the office reset, chooses its own password before anything else.
 * The root navigator shows this in place of the role's screens for as long as
 * the server says `mustChangePassword`; saving it lets the person in.
 */
function SetPasswordScreen() {
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [isHidden, setIsHidden] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const repeatRef = useRef(null);

  async function handleSubmit() {
    if (isSubmitting) {
      return;
    }

    const errors = validateNewPasswordForm({ newPassword, repeatPassword });
    setFieldErrors(errors);
    setErrorMessage(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      await setOwnPassword(newPassword);
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const toggleHidden = () => setIsHidden((hidden) => !hidden);

  return (
    <Screen centered testID="set-password-screen">
      <BrandHeader />
      <FormSection title={t("Set your password")} description={t("Please set your own password to continue.")}>
        <ErrorBanner message={errorMessage} testID="set-password-error" />

        <PasswordField
          label={t("New password")}
          value={newPassword}
          onChangeText={setNewPassword}
          error={fieldErrors.newPassword}
          placeholder={t("At least 8 characters")}
          hidden={isHidden}
          onToggleHidden={toggleHidden}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => repeatRef.current?.focus()}
          editable={!isSubmitting}
          testID="set-password-new"
        />
        <PasswordField
          ref={repeatRef}
          label={t("Repeat the new password")}
          value={repeatPassword}
          onChangeText={setRepeatPassword}
          error={fieldErrors.repeatPassword}
          hidden={isHidden}
          onToggleHidden={toggleHidden}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          editable={!isSubmitting}
          testID="set-password-repeat"
        />

        <Button title={t("Save and continue")} icon="checkmark-outline" size="lg" onPress={handleSubmit} loading={isSubmitting} style={styles.submit} testID="set-password-submit" />
      </FormSection>

      <View style={styles.footer}>
        <LinkText title={t("Sign out")} onPress={signOut} testID="set-password-sign-out" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  submit: { marginBottom: spacing.md },
  footer: { alignItems: "center", marginTop: spacing.md },
});

export default SetPasswordScreen;
