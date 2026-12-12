import { useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import Config from "react-native-config";
import Screen from "../../../components/Screen";
import BrandHeader from "../../../components/BrandHeader";
import TextField from "../../../components/TextField";
import PasswordField from "../../../components/PasswordField";
import Button from "../../../components/Button";
import FormSection from "../../../components/FormSection";
import ErrorBanner from "../../../components/ErrorBanner";
import LinkText from "../../../components/LinkText";
import { SCREENS } from "../../../constants/screens.constants";
import { signIn } from "../session.service";
import { validateLoginForm } from "../../../utils/validation.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";
import LanguageSwitch from "../../setup/components/LanguageSwitch";

/**
 * Sign in (app-plan.md §1.0) — email + password against POST /auth/mobile/
 * login. Field errors are the client's, the banner is whatever the server
 * said, verbatim. When the account has a second factor outstanding, the
 * screen hands the pre-auth token to the code step; otherwise the session
 * service signs in and the root navigator switches stacks on its own.
 *
 * Forgot password stays on the web (app-plan.md §1.0): the link opens the
 * web app's reset page in the browser when WEB_APP_URL is configured.
 *
 * The password starts hidden and goes back to hidden whenever the screen is
 * left (the code step is pushed on top of it), so returning never finds it
 * showing.
 *
 * Restyled 2026-12-12 (app redesign v2): the form in one white card under
 * the logo, one navy Log in button.
 */
function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordHidden, setIsPasswordHidden] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordRef = useRef(null);

  // Leaving the screen puts the password back out of sight. `addListener`
  // returns the unsubscribe, which is exactly the effect's cleanup.
  useEffect(() => navigation.addListener("blur", () => setIsPasswordHidden(true)), [navigation]);

  async function handleSubmit() {
    // The double-submit guard: the button is disabled while a request is in
    // flight, and this catches a second call that arrives anyway (the
    // keyboard's "done" key fires independently of the button).
    if (isSubmitting) {
      return;
    }

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await signIn(email, password);

      if (result.requiresTwoFactor) {
        navigation.navigate(SCREENS.TWO_FACTOR, {
          preAuthToken: result.preAuthToken,
          email: result.email,
        });
      }
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleForgotPassword() {
    if (Config.WEB_APP_URL) {
      Linking.openURL(`${Config.WEB_APP_URL}/forgot-password`);
    }
  }

  return (
    <Screen centered testID="login-screen">
      <LanguageSwitch />
      <BrandHeader />
      <FormSection title={t("Welcome back")} description={t("Sign in to your account to continue")}>
      <ErrorBanner message={errorMessage} testID="login-error" />

      <TextField
        label={t("Email")}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        placeholder={t("you@example.com")}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!isSubmitting}
        testID="login-email"
      />
      <PasswordField
        ref={passwordRef}
        label={t("Password")}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        placeholder="••••••••"
        hidden={isPasswordHidden}
        onToggleHidden={() => setIsPasswordHidden((hidden) => !hidden)}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        editable={!isSubmitting}
        testID="login-password"
      />

      <Button title={t("Log in")} icon="log-in-outline" size="lg" onPress={handleSubmit} loading={isSubmitting} style={styles.submit} testID="login-submit" />
      </FormSection>

      <View style={styles.footer}>
        <LinkText title={t("Forgot password?")} onPress={handleForgotPassword} testID="login-forgot" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  submit: { marginBottom: spacing.md },
  footer: { alignItems: "center" },
});

export default LoginScreen;
