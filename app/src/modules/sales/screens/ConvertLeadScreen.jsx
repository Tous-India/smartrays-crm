import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import TextField from "../../../components/TextField";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ChoiceChips from "../../../components/ChoiceChips";
import OfflineNote from "../../../components/OfflineNote";
import PersonPicker from "../components/PersonPicker";
import useIsOnline from "../../../hooks/useIsOnline";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { changeLeadStatus, convertLead, createCustomerContract } from "../api/salesApi";
import { billingTypeOptions, isEmail, leadTitle, toNumberOrNull } from "../sales.utils";
import { confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Convert a lead to a customer (2026-12-11, app parity B2) — the web's
 * ConvertToCustomerModal and its steps, in the same order:
 *
 *   1. POST /leads/:id/convert        company, email, phone, source, billing
 *                                     type, project manager (required)
 *   2. POST /customers/:id/contracts  { type: "onetime", amount } — the
 *                                     contract amount (required)
 *   3. PATCH /leads/:id/status won    only when the person chose "Won"
 *
 * Then the new customer opens. If step 1 worked but a later one did not, the
 * customer exists: the app says what is left to do and still opens it —
 * pressing Convert again would make a second customer.
 *
 * `route.params`: `{ lead, markWon }`.
 */
function ConvertLeadScreen({ navigation, route }) {
  const { lead, markWon = false } = route.params;
  const isOnline = useIsOnline();
  const { users } = useUserDirectory();
  const [companyName, setCompanyName] = useState(lead.companyName || lead.name || "");
  const [email, setEmail] = useState(lead.email || "");
  const [phone, setPhone] = useState(lead.phone || "");
  const [source, setSource] = useState(lead.source || "");
  const [billingType, setBillingType] = useState("");
  const [projectManagerId, setProjectManagerId] = useState(null);
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const amountValue = toNumberOrNull(amount);
  const problems = {
    companyName: !companyName.trim() ? t("Enter the company name.") : null,
    email: email.trim() && !isEmail(email) ? t("Enter a correct email.") : null,
    projectManagerId: !projectManagerId ? t("Choose the project manager.") : null,
    amount: amountValue === null || amountValue < 0 ? t("Enter the contract amount.") : null,
  };
  const hasProblem = Object.values(problems).some(Boolean);
  const show = (field) => (touched ? problems[field] || undefined : undefined);

  const save = async () => {
    setTouched(true);
    if (hasProblem) return;
    setBusy(true);
    setError(null);

    let customer;
    try {
      const payload = { companyName: companyName.trim(), email: email.trim(), phone: phone.trim(), source: source.trim(), projectManagerId };
      if (billingType) payload.billingType = billingType;
      customer = (await convertLead(lead._id, payload)).data.data;
    } catch (convertError) {
      setError(messageFromError(convertError));
      setBusy(false);
      return;
    }

    const leftToDo = [];
    try {
      await createCustomerContract(customer._id, { type: "onetime", amount: amountValue });
    } catch {
      leftToDo.push(t("the contract amount"));
    }
    if (markWon) {
      try {
        await changeLeadStatus(lead._id, "won");
      } catch {
        leftToDo.push(t("marking the lead Won"));
      }
    }

    setBusy(false);
    if (leftToDo.length) {
      showProblem({ message: t("The customer was made, but {what} was not saved. Add it in the CRM.", { what: leftToDo.join(", ") }) });
    } else {
      confirmDone(t("Lead converted to customer"), { afterLeaving: true });
    }
    navigation.replace(SCREENS.CUSTOMER_DETAIL, { customerId: customer._id });
  };

  return (
    <Screen
      testID="convert-lead-screen"
      footer={
        <StickyFooter>
          {error ? <ErrorBanner message={error} testID="convert-error" /> : null}
          <Button title={t("Convert")} icon="swap-horizontal" onPress={save} loading={busy} disabled={!isOnline} size="lg" testID="convert-save" />
          {!isOnline ? <OfflineNote what={t("converting a lead")} /> : null}
        </StickyFooter>
      }
    >
      <ScreenHeader title={markWon ? t("Won — make the customer") : t("Convert to customer")} subtitle={leadTitle(lead)} onBack={() => navigation.goBack()} />

      <FormSection title={t("Customer details")}>
        <TextField label={t("Company name (required)")} value={companyName} onChangeText={setCompanyName} autoCapitalize="words" error={show("companyName")} testID="convert-company" />
        <TextField label={t("Phone")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="convert-phone" />
        <TextField label={t("Email")} value={email} onChangeText={setEmail} keyboardType="email-address" error={show("email")} testID="convert-email" />
        <TextField label={t("Source")} value={source} onChangeText={setSource} testID="convert-source" />
        <Text style={[typography.label, styles.label]}>{t("Billing type")}</Text>
        <ChoiceChips options={[{ value: "", label: t("Not set") }, ...billingTypeOptions()]} value={billingType} onChange={setBillingType} testID="convert-billing" />
      </FormSection>

      <FormSection title={t("Project and contract")}>
        <PersonPicker
          label={t("Project manager (required)")}
          people={users}
          value={projectManagerId}
          onChange={setProjectManagerId}
          error={show("projectManagerId")}
          showRole
          testID="convert-pm"
        />
        <TextField
          label={t("Contract amount (₹, required)")}
          value={amount}
          onChangeText={setAmount}
          keyboardType="numeric"
          placeholder={t("For example 250000")}
          error={show("amount")}
          testID="convert-amount"
        />
      </FormSection>

    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
});

export default ConvertLeadScreen;
