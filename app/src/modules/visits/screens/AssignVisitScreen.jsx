import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import SearchBar from "../../../components/SearchBar";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import ToggleRow from "../../../components/ToggleRow";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ChoiceChips from "../../../components/ChoiceChips";
import ListState from "../../../components/ListState";
import OfflineNote from "../../../components/OfflineNote";
import PersonPicker from "../../sales/components/PersonPicker";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import { listAssignees } from "../../team/api/teamApi";
import { createVisit, searchPlaces, listVisitCustomerOptions, listVisitLeadOptions } from "../api/visitApi";
import { getFreshFix } from "../visits.utils";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { startOfDay } from "../../../utils/date.utils";
import { parsePlaceInput } from "../../../utils/geocode.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

// The web's list (visit.constants.js#VISIT_PURPOSES); the English word is what is saved.
export const VISIT_PURPOSES = [
  { value: "Site survey", label: markT("Site survey") },
  { value: "Installation", label: markT("Installation") },
  { value: "Service visit", label: markT("Service visit") },
  { value: "Inspection", label: markT("Inspection") },
  { value: "Net-meter work", label: markT("Net-meter work") },
];

// What to do about a pasted link or coordinates that cannot be used (parsePlaceInput's kinds).
const PASTE_PROBLEMS = {
  shortLink: markT("Short Google Maps links cannot be opened here. Paste the full link, or the coordinates (like 28.99, 77.02)."),
  noCoordinates: markT("This link has no location in it. Paste the full Google Maps link, or the coordinates (like 28.99, 77.02)."),
  badCoordinates: markT("These coordinates are not valid. Write latitude, then longitude, like 28.99, 77.02."),
  outsideIndia: markT("These coordinates are outside India. Write latitude first, then longitude, like 28.99, 77.02."),
};

/** The visit's day at 11:00, local — the web's choice too. */
export function visitDueIso(day) {
  const at = new Date(day);
  at.setHours(11, 0, 0, 0);
  return at.toISOString();
}

function optionName(kind, option) {
  if (kind === "customer") return option.companyName;
  return option.companyName ? `${option.name} (${option.companyName})` : option.name;
}

/**
 * Assign a site visit (2026-12-11, app parity B2) — the web's
 * AssignVisitModal for whoever has services.create: for an existing customer
 * or a new lead (exactly one), what for, who goes, which day, and where.
 *
 * Where: a customer's saved site is used as it is; otherwise "Find" the
 * address and choose from up to five matches (OpenStreetMap, as on the web),
 * paste a Google Maps link or "lat, long", or, standing at the site, "Use my
 * location here". Moving the pin by hand on a map stays in the CRM.
 *
 * `route.params`: `{ leadId, name, siteAddress }` or `{ customerId, name }`
 * from a lead or customer screen; nothing → choose the customer or lead here.
 */
function AssignVisitScreen({ navigation, route }) {
  const params = route?.params || {};
  const fixedKind = params.leadId ? "lead" : params.customerId ? "customer" : null;
  const isOnline = useIsOnline();

  const [kind, setKind] = useState(fixedKind || "customer");
  const [targetId, setTargetId] = useState(params.leadId || params.customerId || null);
  const [query, setQuery] = useState("");
  const [purpose, setPurpose] = useState(VISIT_PURPOSES[0].value);
  const [assignedToId, setAssignedToId] = useState(null);
  const [day, setDay] = useState(startOfDay(new Date()));
  const [address, setAddress] = useState(params.siteAddress || "");
  const [site, setSite] = useState(null); // { lat, lng, how: "found" | "pasted" | "here", label?, accuracy? }
  const [saveToCustomer, setSaveToCustomer] = useState(true);
  const [instructions, setInstructions] = useState("");
  const [finding, setFinding] = useState(null); // "find" | "here" | null
  const [placeNote, setPlaceNote] = useState(null);
  const [places, setPlaces] = useState([]); // matches to choose from
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const people = useServerData(async () => (await listAssignees()).data.data || [], { initialData: [] });
  const options = useServerData(
    async () => ((kind === "lead" ? await listVisitLeadOptions() : await listVisitCustomerOptions()).data.data || []),
    { initialData: [], deps: [kind] }
  );
  const optionRows = Array.isArray(options.data) ? options.data : [];
  const target = optionRows.find((option) => String(option._id) === String(targetId)) || null;
  const savedSite = kind === "customer" && target?.siteLocation ? target.siteLocation : null;
  const targetName = target ? optionName(kind, target) : params.name || "";

  const chooseKind = (value) => {
    setKind(value);
    setTargetId(null);
    setSite(null);
    setAddress("");
    setPlaceNote(null);
    setPlaces([]);
  };

  const chooseTarget = (option) => {
    setTargetId(String(option._id));
    setAddress(option.siteAddress || "");
    setSite(null);
    setPlaceNote(null);
    setPlaces([]);
  };

  const choosePlace = (place) => {
    setSite({ lat: place.lat, lng: place.lng, how: "found", label: place.label });
    setPlaces([]);
  };

  const find = async () => {
    if (!address.trim()) {
      setPlaceNote(t("Write the address first."));
      return;
    }
    setPlaceNote(null);
    setPlaces([]);
    const pasted = parsePlaceInput(address);
    if (pasted.kind === "point") {
      setSite({ lat: pasted.lat, lng: pasted.lng, how: "pasted" });
      return;
    }
    if (pasted.kind !== "text") {
      setPlaceNote(t(PASTE_PROBLEMS[pasted.kind]));
      return;
    }
    setFinding("find");
    try {
      const found = await searchPlaces(address.trim());
      if (found) {
        setPlaces(found.results);
        if (!found.exact) {
          setPlaceNote(
            found.house
              ? t("Exact house not found — showing {area}. At the site, use your location for the exact spot.", { area: found.area })
              : t("Exact place not found — showing {area}. At the site, use your location for the exact spot.", { area: found.area })
          );
        }
      } else {
        setPlaceNote(t("Address not found. Write it another way, or use your location at the site."));
      }
    } catch {
      setPlaceNote(t("Could not search the address. Try again, or use your location at the site."));
    } finally {
      setFinding(null);
    }
  };

  const useHere = async () => {
    setFinding("here");
    setPlaceNote(null);
    setPlaces([]);
    try {
      const fix = await getFreshFix();
      setSite({ lat: fix.lat, lng: fix.lng, how: "here", accuracy: fix.accuracy });
    } catch (fixError) {
      setPlaceNote(fixError.message);
    } finally {
      setFinding(null);
    }
  };

  const problems = {
    target: !targetId ? (kind === "lead" ? t("Choose the lead.") : t("Choose the customer.")) : null,
    person: !assignedToId ? t("Choose who goes.") : null,
    site: !site && !savedSite ? t("Find the address, or use your location at the site.") : null,
    day: !day ? t("Choose the day.") : null,
  };
  const hasProblem = Object.values(problems).some(Boolean);

  const save = async () => {
    setTouched(true);
    if (hasProblem) return;
    setBusy(true);
    setError(null);
    try {
      await createVisit({
        // Exactly one of the two (the server checks it too).
        ...(kind === "lead" ? { leadId: targetId } : { customerId: targetId, saveToCustomer: Boolean(site) && saveToCustomer }),
        purpose,
        assignedToId,
        dueDate: visitDueIso(day),
        ...(site ? { site: { lat: site.lat, lng: site.lng } } : {}),
        // A pasted link or coordinates set the place; they are not an address.
        siteAddress: parsePlaceInput(address).kind === "text" ? address.trim() || undefined : undefined,
        instructions: instructions.trim() || undefined,
      });
      confirmDone(t("Visit assigned — they will get a notification"), { afterLeaving: true });
      navigation.goBack();
    } catch (saveError) {
      setError(messageFromError(saveError));
    } finally {
      setBusy(false);
    }
  };

  const needle = query.trim().toLowerCase();
  const shownOptions = optionRows.filter((option) => !needle || optionName(kind, option).toLowerCase().includes(needle) || String(option.phone || "").includes(needle));
  const purposeOptions = VISIT_PURPOSES.map((option) => ({ value: option.value, label: t(option.label) }));

  return (
    <Screen
      testID="assign-visit-screen"
      footer={
        <StickyFooter>
          {error ? <ErrorBanner message={error} testID="visit-error" /> : null}
          <Button title={t("Assign visit")} icon="send" onPress={save} loading={busy} disabled={!isOnline} size="lg" testID="visit-save" />
          {!isOnline ? <OfflineNote what={t("assigning a visit")} /> : null}
        </StickyFooter>
      }
    >
      <ScreenHeader title={t("Assign a site visit")} subtitle={targetName || undefined} onBack={() => navigation.goBack()} />

      {!fixedKind ? (
        <FormSection title={t("Visit for")}>
          <ChoiceChips
            options={[
              { value: "customer", label: t("Existing customer") },
              { value: "lead", label: t("New lead") },
            ]}
            value={kind}
            onChange={chooseKind}
            testID="visit-for"
          />
          {target ? (
            <Pressable onPress={() => setTargetId(null)} accessibilityRole="button" accessibilityLabel={t("Change")} style={styles.chosen} testID="visit-target-change">
              <Ionicons name="checkmark-circle" size={20} color={colors.brandNavy} />
              <Text style={[typography.bodyStrong, styles.chosenText]}>{targetName}</Text>
              <Text style={styles.change}>{t("Change")}</Text>
            </Pressable>
          ) : (
            <>
              <SearchBar value={query} onChangeText={setQuery} placeholder={t("Search by name")} accessibilityLabel={t("Search by name")} style={styles.gap} testID="visit-target-search" />
              <ListState
                isLoading={options.isLoading}
                error={options.error}
                onRetry={options.refetch}
                isEmpty={shownOptions.length === 0}
                emptyText={kind === "lead" ? t("No open leads.") : t("No customers here.")}
                skeletonCount={2}
                testID="visit-targets"
              />
              {shownOptions.slice(0, 30).map((option) => (
                <Pressable key={option._id} onPress={() => chooseTarget(option)} accessibilityRole="button" style={styles.option} testID={`visit-target-${option._id}`}>
                  <Text style={typography.body} numberOfLines={1}>
                    {optionName(kind, option)}
                  </Text>
                  {option.phone ? <Text style={[typography.small, styles.sub]}>{option.phone}</Text> : null}
                </Pressable>
              ))}
            </>
          )}
          {touched && problems.target ? <Text style={styles.error}>{problems.target}</Text> : null}
        </FormSection>
      ) : null}

      <FormSection title={t("Visit details")}>
        <Text style={[typography.label, styles.label]}>{t("What is the visit for?")}</Text>
        <ChoiceChips options={purposeOptions} value={purpose} onChange={setPurpose} testID="visit-purpose" />
        <View style={styles.gap} />
        <PersonPicker label={t("Who goes")} people={Array.isArray(people.data) ? people.data : []} value={assignedToId} onChange={setAssignedToId} error={touched ? problems.person || undefined : undefined} testID="visit-person" />
        <DateField label={t("Day")} value={day} onChange={setDay} minimumDate={startOfDay(new Date())} error={touched ? problems.day || undefined : undefined} testID="visit-day" />
        <TextField
          label={t("Instructions (optional)")}
          value={instructions}
          onChangeText={setInstructions}
          multiline
          maxLength={500}
          style={styles.multiline}
          placeholder={t("For example: check the inverter error and photograph the meter.")}
          testID="visit-instructions"
        />
      </FormSection>

      <FormSection title={t("Where exactly")}>
        <TextField label={t("Site address")} value={address} onChangeText={setAddress} multiline style={styles.multiline} testID="visit-address" />
        <View style={styles.row}>
          <Button title={t("Find")} icon="search" variant="secondary" onPress={find} loading={finding === "find"} disabled={Boolean(finding)} style={styles.half} testID="visit-find" />
          <Button title={t("I am here")} icon="locate" variant="secondary" onPress={useHere} loading={finding === "here"} disabled={Boolean(finding)} style={styles.half} testID="visit-here" />
        </View>
        {site ? (
          <View style={styles.place} testID="visit-site-set">
            <Ionicons name="location" size={20} color={colors.brandNavy} />
            <Text style={[typography.small, styles.placeText]}>
              {site.how === "here"
                ? t("The site is where you are now.")
                : site.how === "pasted"
                  ? t("The site is the location you pasted.")
                  : t("Found: {place}", { place: site.label || "" })}
            </Text>
          </View>
        ) : savedSite ? (
          <View style={styles.place} testID="visit-site-saved">
            <Ionicons name="location" size={20} color={colors.brandNavy} />
            <Text style={[typography.small, styles.placeText]}>{t("The customer's saved site will be used.")}</Text>
          </View>
        ) : null}
        {placeNote ? <Text style={styles.error}>{placeNote}</Text> : null}
        {places.length > 0 ? (
          <View style={styles.places} testID="visit-places">
            <Text style={[typography.label, styles.label]}>{t("Choose the right place")}</Text>
            {places.map((place, index) => (
              <Pressable key={place.label} onPress={() => choosePlace(place)} accessibilityRole="button" style={styles.option} testID={`visit-place-${index}`}>
                <Text style={typography.body}>{place.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {touched && problems.site ? <Text style={styles.error}>{problems.site}</Text> : null}
        <Text style={[typography.small, styles.hint]}>{t("Arrived and Done work only near the site. To move the pin exactly, use the CRM.")}</Text>
        {kind === "customer" && target && site ? (
          <View style={styles.gap}>
            <ToggleRow label={t("Save this spot as the customer's site")} value={saveToCustomer} onValueChange={setSaveToCustomer} testID="visit-save-site" />
          </View>
        ) : null}
      </FormSection>

    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  gap: { marginTop: spacing.lg },
  multiline: { minHeight: 72, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  half: { flex: 1 },
  place: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.sm },
  places: { marginTop: spacing.md },
  placeText: { flex: 1, color: colors.textPrimary },
  sub: { color: colors.textSecondary, marginTop: 2 },
  hint: { color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.md },
  error: { ...typography.small, color: colors.danger, marginTop: spacing.xs },
  chosen: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: layout.minTap + 4,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brandNavy,
    backgroundColor: colors.navyTint,
  },
  chosenText: { flex: 1 },
  change: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
  option: {
    minHeight: layout.minTap + 4,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginBottom: spacing.sm,
  },
});

export default AssignVisitScreen;
