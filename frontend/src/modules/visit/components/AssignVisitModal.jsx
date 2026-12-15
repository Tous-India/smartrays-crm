import { useEffect, useMemo, useState } from "react";
import { App, Checkbox, DatePicker, Input, Modal, Segmented, Select, Tag } from "antd";
import dayjs from "dayjs";
import { createVisit, listVisitAssignees, listVisitCustomers, listVisitLeads } from "../api/visitApi";
import { VISIT_PURPOSES } from "../constants/visit.constants";
import AddressSearch from "../../../components/AddressSearch";
import { parsePlaceInput } from "../../../utils/geocode.utils";
import VisitMap from "./VisitMap";

const FOR_OPTIONS = [
  { value: "customer", label: "Existing customer" },
  { value: "lead", label: "New lead" },
];

function leadLabel(lead) {
  const name = lead.companyName ? `${lead.name} (${lead.companyName})` : lead.name;
  return lead.phone ? `${name} · ${lead.phone}` : name;
}

/**
 * Assign a site visit (2026-10-22) — admin or manager. Five things, in order:
 * who it is for (an existing customer or, since 11 Dec 2026, a new lead),
 * what for, who goes, which day, where exactly (prefilled from the customer's
 * saved site; otherwise "Find" the address, paste a Google Maps link, or tap the
 * map, then drag the pin to the exact spot). For a customer
 * the picked spot can be saved for next time; a lead is never changed.
 */
function AssignVisitModal({ defaultDate, onClose, onAssigned }) {
  const { message } = App.useApp();
  const [visitFor, setVisitFor] = useState("customer");
  const [customers, setCustomers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [people, setPeople] = useState([]);
  const [customerId, setCustomerId] = useState(null);
  const [leadId, setLeadId] = useState(null);
  const [purpose, setPurpose] = useState(VISIT_PURPOSES[0]);
  const [assignedToId, setAssignedToId] = useState(null);
  const [date, setDate] = useState(defaultDate || dayjs());
  const [site, setSite] = useState(null);
  const [focus, setFocus] = useState(null); // where the map should look; only a search or a saved site moves it
  const [address, setAddress] = useState("");
  const [saveToCustomer, setSaveToCustomer] = useState(true);
  const [instructions, setInstructions] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    listVisitCustomers()
      .then((response) => setCustomers(response.data.data))
      .catch(() => setCustomers([]));
    listVisitLeads()
      .then((response) => setLeads(response.data.data))
      .catch(() => setLeads([]));
    listVisitAssignees()
      .then((response) => setPeople(response.data.data))
      .catch(() => setPeople([]));
  }, []);

  const customer = useMemo(() => customers.find((c) => c._id === customerId), [customers, customerId]);

  function placeSite({ lat, lng, zoom }) {
    setSite({ lat, lng });
    setFocus({ lat, lng, zoom });
  }

  function chooseCustomer(id) {
    setCustomerId(id);
    const chosen = customers.find((c) => c._id === id);
    setAddress(chosen?.siteAddress || "");
    if (chosen?.siteLocation?.lat != null) placeSite({ lat: chosen.siteLocation.lat, lng: chosen.siteLocation.lng, zoom: 16 });
    else setSite(null);
  }

  function chooseLead(id) {
    setLeadId(id);
    const chosen = leads.find((lead) => lead._id === id);
    setAddress(chosen?.siteAddress || "");
    setSite(null);
  }

  function chooseFor(value) {
    setVisitFor(value);
    setCustomerId(null);
    setLeadId(null);
    setAddress("");
    setSite(null);
  }

  async function save() {
    setIsSaving(true);
    try {
      await createVisit({
        // Exactly one of the two (the server checks it too).
        ...(visitFor === "lead" ? { leadId } : { customerId, saveToCustomer }),
        purpose,
        assignedToId,
        dueDate: date.hour(11).minute(0).second(0).toISOString(),
        site,
        // A pasted link or coordinates placed the pin; they are not an address.
        siteAddress: parsePlaceInput(address).kind === "text" ? address.trim() || undefined : undefined,
        instructions: instructions.trim() || undefined,
      });
      message.success("Visit assigned — they will get a notification");
      onAssigned();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not assign the visit");
    } finally {
      setIsSaving(false);
    }
  }

  const ready = (visitFor === "lead" ? leadId : customerId) && assignedToId && site && date;

  return (
    <Modal open title="Assign a site visit" onCancel={onClose} width={640} okText="Assign visit" onOk={save} okButtonProps={{ disabled: !ready, loading: isSaving, size: "large" }} cancelButtonProps={{ size: "large" }}>
      <div className="space-y-4">
        <div>
          <div className="mb-1 font-semibold">Visit for</div>
          <Segmented block size="large" value={visitFor} onChange={chooseFor} options={FOR_OPTIONS} />
        </div>

        <div>
          {visitFor === "lead" ? (
            <Select className="w-full" size="large" showSearch optionFilterProp="label" placeholder="Choose the lead" value={leadId} onChange={chooseLead} options={leads.map((lead) => ({ value: lead._id, label: leadLabel(lead) }))} notFoundContent="No open leads" />
          ) : (
            <Select className="w-full" size="large" showSearch optionFilterProp="label" placeholder="Choose the customer" value={customerId} onChange={chooseCustomer} options={customers.map((c) => ({ value: c._id, label: c.companyName }))} />
          )}
        </div>

        <div>
          <div className="mb-1 font-semibold">What is the visit for?</div>
          <div className="flex flex-wrap gap-2">
            {VISIT_PURPOSES.map((option) => (
              <Tag.CheckableTag key={option} checked={purpose === option} onChange={() => setPurpose(option)} className="!px-3 !py-1 text-sm">
                {option}
              </Tag.CheckableTag>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 font-semibold">Who goes</div>
            <Select className="w-full" size="large" showSearch optionFilterProp="label" placeholder="Choose a person" value={assignedToId} onChange={setAssignedToId} options={people.map((p) => ({ value: p._id, label: p.name }))} />
          </div>
          <div>
            <div className="mb-1 font-semibold">Day</div>
            <DatePicker className="w-full" size="large" value={date} onChange={(value) => value && setDate(value)} allowClear={false} format="ddd, DD MMM YYYY" />
          </div>
        </div>

        <div>
          <div className="mb-1 font-semibold">Where exactly</div>
          <AddressSearch key={`${visitFor}-${customerId || leadId}`} value={address} onChange={setAddress} onPlace={placeSite} placeholder="Site address, Google Maps link, or lat, long" />
          <div className="mt-4">
            <VisitMap site={site} onPick={setSite} focus={focus} height={260} />
          </div>
          <div className="mt-1 text-xs text-ink-500">
            {site ? "Drag the pin or tap the map to move the site. Arrived and Done work only within 200 m of it." : "Find the address, paste a Google Maps link, or tap the map to place the site."}
          </div>
          {visitFor === "customer" && customer && (
            <Checkbox className="!mt-4" checked={saveToCustomer} onChange={(event) => setSaveToCustomer(event.target.checked)}>
              Save this spot as {customer.companyName}'s site
            </Checkbox>
          )}
        </div>

        <div>
          <div className="mb-1 font-semibold">Instructions <span className="font-normal text-ink-500">(optional)</span></div>
          <Input.TextArea rows={2} maxLength={500} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="For example: check the inverter error and photograph the meter." />
        </div>
      </div>
    </Modal>
  );
}

export default AssignVisitModal;
