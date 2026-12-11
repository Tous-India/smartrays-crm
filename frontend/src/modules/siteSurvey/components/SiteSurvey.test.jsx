import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SiteSurveyFormModal from "./SiteSurveyFormModal";
import SiteSurveysSection from "./SiteSurveysSection";
import useSessionStore from "../../../store/sessionStore";
import { createSiteSurvey, updateSiteSurvey, listSiteSurveys } from "../api/siteSurveyApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  const mockMessage = { success: vi.fn(), error: vi.fn(), warning: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});
vi.mock("../api/siteSurveyApi", () => ({
  listSiteSurveys: vi.fn(),
  createSiteSurvey: vi.fn(async () => ({ data: { data: { _id: "s-new" } } })),
  updateSiteSurvey: vi.fn(async () => ({ data: { data: { _id: "s1" } } })),
  removeSiteSurveyRoofPhoto: vi.fn(),
}));

const LEAD = { kind: "lead", id: "lead-1" };
const DEFAULTS = { customerName: "Ramesh", mobile: "9876543210", billingAddress: "House 12, Rohtak" };

const SAVED = {
  _id: "s1",
  kind: "lead",
  surveyDate: "2026-12-11T00:00:00.000Z",
  sanctionedLoadKw: 5,
  systemType: "hybrid",
  backupRequired: true,
  batteryType: "lithium",
  criticalLoad: "Fridge",
  customerName: "Ramesh",
  email: null,
  mobile: "9876543210",
  mobile2: null,
  billingAddress: "House 12, Rohtak",
  shippingSameAsBilling: true,
  shippingAddress: "House 12, Rohtak",
  areaAvailable: "800 sq ft",
  proposedCapacityKw: 4,
  netMeterRequired: true,
  discom: "dhbvn",
  discomOther: null,
  plantType: "domestic",
  specialInstruction: null,
  roofPhoto: null,
  createdBy: { _id: "e1", name: "Field Tech" },
  canEdit: true,
};

function openForm(props = {}) {
  const onSaved = vi.fn();
  render(<SiteSurveyFormModal open target={LEAD} defaults={DEFAULTS} onClose={vi.fn()} onSaved={onSaved} {...props} />);
  return { onSaved, dialog: screen.getByRole("dialog") };
}

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: { _id: "m1", role: "manager", permissions: {} } });
});

describe("SiteSurveyFormModal", () => {
  it("labels every field in English and Hindi", () => {
    const { dialog } = openForm();
    expect(within(dialog).getByText("Date of survey")).toBeInTheDocument();
    expect(within(dialog).getByText("/ सर्वे की तारीख")).toBeInTheDocument();
    expect(within(dialog).getByText("/ स्वीकृत लोड (kW)")).toBeInTheDocument();
    expect(within(dialog).getByText("/ बिलिंग पता")).toBeInTheDocument();
    expect(within(dialog).getByText("/ बिजली कंपनी")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save survey / सेव करें" })).toBeInTheDocument();
  });

  it("will not save without the required fields", async () => {
    const user = userEvent.setup();
    const { dialog } = openForm({ defaults: {} });

    await user.click(within(dialog).getByRole("button", { name: "Save survey / सेव करें" }));
    expect(await within(dialog).findByText("Sanctioned load (kW) is required / स्वीकृत लोड (kW) ज़रूरी है")).toBeInTheDocument();
    expect(within(dialog).getByText("System type is required / सिस्टम का प्रकार ज़रूरी है")).toBeInTheDocument();
    expect(within(dialog).getByText("Mobile is required / मोबाइल ज़रूरी है")).toBeInTheDocument();
    expect(within(dialog).getByText("Billing address is required / बिलिंग पता ज़रूरी है")).toBeInTheDocument();
    expect(within(dialog).getByText("Proposed capacity (kW) is required / प्रस्तावित क्षमता (kW) ज़रूरी है")).toBeInTheDocument();
    expect(createSiteSurvey).not.toHaveBeenCalled();
  });

  it("asks the Hybrid questions only for Hybrid, and requires them", async () => {
    const user = userEvent.setup();
    const { dialog } = openForm();

    expect(within(dialog).queryByTestId("hybrid-fields")).not.toBeInTheDocument();
    await user.click(within(dialog).getByText("Hybrid / हाइब्रिड"));
    const hybrid = within(dialog).getByTestId("hybrid-fields");
    expect(within(hybrid).getByText("Backup required?")).toBeInTheDocument();
    expect(within(hybrid).getByText("Lithium / लिथियम")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Save survey / सेव करें" }));
    expect(await within(dialog).findByText("Battery is required / बैटरी ज़रूरी है")).toBeInTheDocument();

    await user.click(within(dialog).getByText("On-grid / ऑन-ग्रिड"));
    expect(within(dialog).queryByTestId("hybrid-fields")).not.toBeInTheDocument();
  });

  it("saves a new survey on the lead, prefilled from it", async () => {
    const user = userEvent.setup();
    const { dialog, onSaved } = openForm();

    expect(within(dialog).getByDisplayValue("9876543210")).toBeInTheDocument();
    const [sanctioned, proposed] = within(dialog).getAllByRole("spinbutton");
    await user.type(sanctioned, "5");
    await user.type(proposed, "4");
    await user.click(within(dialog).getByText("On-grid / ऑन-ग्रिड"));
    await user.click(within(dialog).getByText("UHBVN"));
    await user.click(within(dialog).getByRole("button", { name: "Save survey / सेव करें" }));

    await waitFor(() => expect(createSiteSurvey).toHaveBeenCalled());
    const [payload, photo] = createSiteSurvey.mock.calls[0];
    expect(payload).toEqual(
      expect.objectContaining({
        leadId: "lead-1",
        sanctionedLoadKw: 5,
        proposedCapacityKw: 4,
        systemType: "on_grid",
        discom: "uhbvn",
        mobile: "9876543210",
        billingAddress: "House 12, Rohtak",
        shippingSameAsBilling: true,
      })
    );
    expect(payload.surveyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(payload).not.toHaveProperty("customerId");
    expect(photo).toBeNull();
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it("Discom 'Others' asks for the name", async () => {
    const user = userEvent.setup();
    const { dialog } = openForm();
    await user.click(within(dialog).getByText("Others / अन्य"));
    expect(within(dialog).getByText("Discom name")).toBeInTheDocument();
  });

  it("edits a saved survey: shows its values and sends a PATCH", async () => {
    const user = userEvent.setup();
    const { dialog } = openForm({ survey: SAVED });

    expect(within(dialog).getByDisplayValue("Fridge")).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue("800 sq ft")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Save survey / सेव करें" }));

    await waitFor(() => expect(updateSiteSurvey).toHaveBeenCalled());
    const [id, payload] = updateSiteSurvey.mock.calls[0];
    expect(id).toBe("s1");
    expect(payload).toEqual(expect.objectContaining({ systemType: "hybrid", batteryType: "lithium", backupRequired: true }));
    expect(createSiteSurvey).not.toHaveBeenCalled();
  });

  it("read-only: no save button, inputs disabled", () => {
    const { dialog } = openForm({ survey: { ...SAVED, canEdit: false }, readOnly: true });
    expect(within(dialog).queryByRole("button", { name: "Save survey / सेव करें" })).not.toBeInTheDocument();
    expect(within(dialog).getByDisplayValue("Fridge")).toBeDisabled();
  });
});

describe("SiteSurveysSection", () => {
  it("lists the surveys of a lead; Edit when allowed, Open when not", async () => {
    listSiteSurveys.mockResolvedValue({ data: { data: [SAVED, { ...SAVED, _id: "s2", systemType: "on_grid", proposedCapacityKw: 3, canEdit: false }] } });
    render(<SiteSurveysSection target={LEAD} defaults={DEFAULTS} />);

    expect(await screen.findByText(/Hybrid · 4 kW/)).toBeInTheDocument();
    expect(screen.getByText(/On-grid · 3 kW/)).toBeInTheDocument();
    expect(listSiteSurveys).toHaveBeenCalledWith({ leadId: "lead-1" });
    expect(screen.getByRole("button", { name: /Edit survey/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open survey/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New survey/ })).toBeInTheDocument();
  });

  it("asks for a customer's surveys by customerId; no 'New survey' for a salesperson", async () => {
    useSessionStore.setState({ user: { _id: "s1", role: "sales_associate", permissions: {} } });
    listSiteSurveys.mockResolvedValue({ data: { data: [] } });
    render(<SiteSurveysSection target={{ kind: "customer", id: "cust-1" }} />);

    expect(await screen.findByText("No site survey yet")).toBeInTheDocument();
    expect(listSiteSurveys).toHaveBeenCalledWith({ customerId: "cust-1" });
    expect(screen.queryByRole("button", { name: /New survey/ })).not.toBeInTheDocument();
  });
});
