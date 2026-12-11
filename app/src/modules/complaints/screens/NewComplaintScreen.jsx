import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import TextField from "../../../components/TextField";
import ChoiceChips from "../../../components/ChoiceChips";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import LinkText from "../../../components/LinkText";
import useSessionStore from "../../../store/sessionStore";
import { createComplaint, searchComplaintCustomers } from "../api/complaintApi";
import { COMPLAINT_SOURCES, canAddComplaint } from "../complaints.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK } from "../../../theme/tones";
import { t } from "../../../i18n";

const SEARCH_DELAY_MS = 350;

/**
 * New complaint from the staff side (2026-12-11): the admin, or anyone in the
 * Service department. How it reached us (required), the customer — picked
 * from the list by name, or typed when they are not a customer yet — a
 * phone, the address and what is wrong. It joins the same list and the same
 * assign → visit → resolve flow as one from the public form.
 *
 * Sent with an Idempotency-Key (one per screen), so a retry on a weak
 * connection never makes two.
 */
function NewComplaintScreen({ navigation }) {
  const user = useSessionStore((state) => state.user);
  const { keyFor } = useRequestKeys();
  const [source, setSource] = useState(null);
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [customer, setCustomer] = useState(null); // { _id, companyName }
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const text = search.trim();
    if (customer || text.length < 2) {
      setOptions([]);
      return undefined;
    }
    let live = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = (await searchComplaintCustomers(text)).data.data || [];
        if (live) setOptions(found);
      } catch {
        if (live) setOptions([]);
      } finally {
        if (live) setSearching(false);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [search, customer]);

  if (!canAddComplaint(user)) {
    return (
      <Screen testID="new-complaint-screen">
        <ScreenHeader title={t("New complaint")} onBack={() => navigation.goBack()} />
        <Text style={typography.body}>{t("Only the admin or the Service department can add a complaint.")}</Text>
      </Screen>
    );
  }

  function check() {
    const found = {};
    if (!source) found.source = t("Choose how the complaint came in.");
    if (!customer && !name.trim()) found.name = t("Pick the customer, or type a name.");
    if (phone.trim() && phone.replace(/\D/g, "").length < 7) found.phone = t("Please enter a valid phone number.");
    if (description.trim().length < 5) found.description = t("Please describe the problem.");
    return found;
  }

  async function save() {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage(t("Some answers are missing — see the red lines."));
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const body = {
        complaintSource: source,
        description: description.trim(),
        ...(customer ? { customerId: customer._id } : { companyName: name.trim() }),
        ...(customer && name.trim() ? { contactName: name.trim() } : {}),
        ...(phone.trim() ? { contactPhone: phone.trim() } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
      };
      const saved = (await createComplaint(body, { requestKey: keyFor("new-complaint") })).data.data;
      navigation.goBack();
      confirmDone(saved?.number ? t("Complaint {number} added", { number: saved.number }) : t("Complaint added"), { afterLeaving: true });
    } catch (error) {
      setMessage(messageFromError(error));
    } finally {
      setSaving(false);
    }
  }

  const clear = (field) => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  const sourceOptions = COMPLAINT_SOURCES.map((item) => ({ value: item.value, label: t(item.label) }));

  return (
    <Screen testID="new-complaint-screen">
      <ScreenHeader title={t("New complaint")} subtitle={t("It goes to the complaint list to be assigned")} onBack={() => navigation.goBack()} />

      <Card style={styles.section}>
        <Text style={styles.label}>{t("How did it come in?")}</Text>
        <ChoiceChips
          options={sourceOptions}
          value={source}
          onChange={(value) => {
            setSource(value);
            clear("source");
          }}
          testID="new-complaint-source"
        />
        {errors.source ? <Text style={styles.error}>{errors.source}</Text> : null}
      </Card>

      <Card style={styles.section}>
        <Text style={styles.label}>{t("Customer")}</Text>
        {customer ? (
          <View style={styles.picked} testID="new-complaint-customer">
            <Ionicons name="business" size={24} color={colors.brandNavy} />
            <Text style={[typography.body, styles.pickedName]}>{customer.companyName}</Text>
            <LinkText title={t("Change")} onPress={() => setCustomer(null)} testID="new-complaint-customer-change" />
          </View>
        ) : (
          <>
            <TextField
              value={search}
              onChangeText={setSearch}
              placeholder={t("Search a customer by name")}
              accessibilityLabel={t("Search a customer by name")}
              containerStyle={styles.searchField}
              testID="new-complaint-search"
            />
            {searching ? <ActivityIndicator color={colors.brandNavy} style={styles.searching} /> : null}
            {options.map((option) => (
              <Pressable
                key={option._id}
                onPress={() => {
                  setCustomer(option);
                  setSearch("");
                  clear("name");
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                testID={`new-complaint-option-${option._id}`}
              >
                <Ionicons name="business-outline" size={22} color={colors.brandNavy} />
                <Text style={[typography.body, styles.optionText]}>{option.companyName}</Text>
              </Pressable>
            ))}
            <Text style={[typography.small, styles.hint]}>{t("Not a customer yet? Type their name below.")}</Text>
          </>
        )}
        <TextField
          label={customer ? t("Who called (optional)") : t("Name")}
          value={name}
          onChangeText={(value) => {
            setName(value);
            clear("name");
          }}
          autoCapitalize="words"
          error={errors.name}
          testID="new-complaint-name"
        />
        <TextField
          label={t("Phone (optional)")}
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            clear("phone");
          }}
          keyboardType="phone-pad"
          error={errors.phone}
          testID="new-complaint-phone"
        />
        <TextField label={t("Address (optional)")} value={address} onChangeText={setAddress} multiline testID="new-complaint-address" />
      </Card>

      <Card style={styles.section}>
        <TextField
          label={t("What is the problem?")}
          value={description}
          onChangeText={(value) => {
            setDescription(value);
            clear("description");
          }}
          multiline
          maxLength={2000}
          style={styles.multiline}
          error={errors.description}
          containerStyle={styles.lastField}
          testID="new-complaint-description"
        />
      </Card>

      <ErrorBanner message={message} testID="new-complaint-error" />
      <PrimaryButton title={t("Add complaint")} icon="checkmark-circle" size="large" onPress={save} loading={saving} disabled={saving} testID="new-complaint-save" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.md },
  label: { ...typography.label, marginBottom: spacing.sm },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
  picked: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  pickedName: { flex: 1, fontWeight: "700" },
  searchField: { marginBottom: spacing.sm },
  searching: { marginVertical: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: INK[200],
    marginBottom: spacing.sm,
    backgroundColor: "#ffffff",
  },
  optionText: { flex: 1 },
  pressed: { opacity: 0.8 },
  hint: { color: colors.textSecondary, marginBottom: spacing.md },
  multiline: { minHeight: 100, textAlignVertical: "top" },
  lastField: { marginBottom: 0 },
});

export default NewComplaintScreen;
