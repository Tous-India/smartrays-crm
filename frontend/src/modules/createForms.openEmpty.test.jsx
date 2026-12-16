import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import useSessionStore from "../store/sessionStore";
import LeadFormModal from "./lead/components/LeadFormModal";
import LogCallModal from "./lead/components/LogCallModal";
import ConvertToCustomerModal from "./lead/components/ConvertToCustomerModal";
import CustomerFormWizard from "./customer/components/CustomerFormWizard";
import ContactFormModal from "./customer/components/ContactFormModal";
import ContractFormModal from "./customer/components/ContractFormModal";
import TeamFormModal from "./team/components/TeamFormModal";
import ServiceFormModal from "./service/components/ServiceFormModal";
import UserFormModal from "./user/components/UserFormModal";
import SiteSurveyFormModal from "./siteSurvey/components/SiteSurveyFormModal";
import NewComplaintModal from "./complaint/components/NewComplaintModal";
import LeaveRequestModal from "./leave/components/LeaveRequestModal";
import AmcFormModal from "./amc/components/AmcFormModal";
import ProjectFormModal from "./project/components/ProjectFormModal";
import ExpenseFormModal from "./expense/components/ExpenseFormModal";
import RecordPaymentModal from "./payment/components/RecordPaymentModal";
import { listAssignees } from "./service/api/serviceApi";

/**
 * Client bug (16 Dec 2026): after saving a New Lead, "New Lead" opened again
 * with the previous lead in it. The pages keep a form's component alive while
 * it is closed, and the values live in that component (`Form.useForm()`), not
 * in the modal's body: `destroyOnHidden` does not clear them. Only Cancel did.
 *
 * Every create form: opens with its defaults only after a save (the page
 * closes it), and after a record was edited in the same form.
 */
const none = vi.hoisted(() => async () => ({ data: { data: [] } }));
vi.mock("./lead/api/leadApi", () => ({ getLeadSources: none }));
vi.mock("../services/userDirectoryApi", () => ({ fetchUserDropdown: none }));
vi.mock("./team/api/teamApi", () => ({ listTeamOptions: none, getTeamTypes: none }));
vi.mock("./user/api/orgOptionsApi", () => ({ getOrgOptions: async () => ({ data: { data: { designations: [], departments: [] } } }), addDesignation: vi.fn(), addDepartment: vi.fn() }));
vi.mock("./service/api/serviceApi", () => ({ listAssignees: vi.fn() }));
vi.mock("./amc/api/amcApi", async (original) => ({ ...(await original()), listCleaningStaff: none }));
vi.mock("./customer/api/customerApi", async (original) => ({ ...(await original()), listCustomers: none }));
vi.mock("./expense/api/expenseApi", async (original) => ({ ...(await original()), getLinkOptions: async () => ({ data: { data: { customers: [], projects: [] } } }) }));

const noop = () => {};
const tree = (Component, props) => (
  <MemoryRouter>
    <Component mode="create" onCancel={noop} onClose={noop} onSubmit={noop} onSaved={noop} onConfirm={noop} isSubmitting={false} users={[]} {...props} />
  </MemoryRouter>
);
const field = (label) => screen.findByLabelText(label);
const type = async (label, value) => {
  const input = await field(label);
  fireEvent.change(input, { target: { value } });
  expect(input.value).toBe(value);
};

beforeEach(() => {
  useSessionStore.setState({ user: { _id: "a", role: "admin" }, isAuthenticated: true, isLoading: false });
  listAssignees.mockReset().mockResolvedValue({ data: { data: [] } });
});

/** [form, its component, a field to fill, extra props, a saved record as props, what that record shows] */
const FORMS = [
  ["lead", LeadFormModal, "Name", {}, { mode: "edit", initialLead: { name: "Old lead", clientType: "residential" } }],
  ["customer", CustomerFormWizard, "Company Name"],
  ["contact", ContactFormModal, "Name", {}, { mode: "edit", initialContact: { name: "Old contact" } }],
  ["contract", ContractFormModal, "Note", {}, { mode: "edit", initialContract: { type: "onetime", label: "Old note" } }],
  ["team", TeamFormModal, "Name", {}, { mode: "edit", initialTeam: { name: "Old team" } }],
  ["service", ServiceFormModal, "Title", {}, { mode: "edit", initialService: { title: "Old service", subtasks: [] } }],
  ["user", UserFormModal, "Name", {}, { mode: "edit", initialUser: { _id: "u1", name: "Old user", role: "employee" } }],
  ["survey", SiteSurveyFormModal, /Special instruction/, { target: { kind: "lead", id: "l1" }, defaults: {} }, { survey: { _id: "s1", specialInstruction: "Old survey", systemType: "on_grid" } }],
  ["complaint", NewComplaintModal, "Contact name"],
  ["leave", LeaveRequestModal, "Reason"],
  ["AMC", AmcFormModal, "Amount (₹)"],
  ["project", ProjectFormModal, "Project name", {}, { project: { _id: "p1", name: "Old project" } }],
  ["claim", ExpenseFormModal, /Notes/, { mode: "claim" }],
  ["payment", RecordPaymentModal, "Notes", { fixedCustomer: { _id: "c1", companyName: "C" } }],
  ["log call", LogCallModal, "Notes"],
];

describe("every create form opens empty", () => {
  it.each(FORMS)("%s: after the last one was saved", async (_name, Component, label, props) => {
    const view = render(tree(Component, { ...props, open: true }));
    await type(label, "12345");

    // The page closes the form when the save succeeds: no Cancel involved.
    view.rerender(tree(Component, { ...props, open: false }));
    view.rerender(tree(Component, { ...props, open: true }));

    await waitFor(() => expect(screen.getByLabelText(label).value).toBe(""));
  });

  it.each(FORMS.filter((row) => row[4]))("%s: after another record was edited", async (_name, Component, label, props, editing) => {
    const view = render(tree(Component, { ...props, ...editing, open: true }));
    await waitFor(() => expect(screen.getByLabelText(label).value).toMatch(/^Old/));

    view.rerender(tree(Component, { ...props, open: false }));
    view.rerender(tree(Component, { ...props, open: true }));
    await waitFor(() => expect(screen.getByLabelText(label).value).toBe(""));

    // And an edit still shows its own record.
    view.rerender(tree(Component, { ...props, open: false }));
    view.rerender(tree(Component, { ...props, ...editing, open: true }));
    await waitFor(() => expect(screen.getByLabelText(label).value).toMatch(/^Old/));
  });
});

describe("the rest of the form starts over too", () => {
  it("New Lead opens on its first step, with its own defaults", async () => {
    const view = render(tree(LeadFormModal, { open: true }));
    await type("Name", "Asha");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("button", { name: "Add Lead" });

    view.rerender(tree(LeadFormModal, { open: false }));
    view.rerender(tree(LeadFormModal, { open: true }));

    expect(await screen.findByRole("button", { name: "Next" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Lead" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Site Survey Status").closest(".ant-select").textContent).toBe("Not Scheduled");
  });

  it("Add Customer opens on its first step", async () => {
    const view = render(tree(CustomerFormWizard, { open: true }));
    await type("Company Name", "Old Co");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("button", { name: "Back" });

    view.rerender(tree(CustomerFormWizard, { open: false }));
    view.rerender(tree(CustomerFormWizard, { open: true }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument());
  });

  it("New site survey is empty after Cancel as well", async () => {
    const props = { target: { kind: "lead", id: "l1" }, defaults: { customerName: "Ramesh" } };
    const view = render(tree(SiteSurveyFormModal, { ...props, open: true }));
    await type(/Special instruction/, "Old");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    view.rerender(tree(SiteSurveyFormModal, { ...props, open: false }));
    view.rerender(tree(SiteSurveyFormModal, { ...props, open: true }));
    await waitFor(() => expect(screen.getByLabelText(/Special instruction/).value).toBe(""));
    expect(screen.getByDisplayValue("Ramesh")).toBeInTheDocument();
  });

  it("Convert to customer does not carry the last lead's contract amount", async () => {
    const view = render(tree(ConvertToCustomerModal, { open: true, lead: { name: "Lead A", email: "a@x.test" } }));
    await type("Contract Amount", "250000");
    view.rerender(tree(ConvertToCustomerModal, { open: false, lead: null }));
    view.rerender(tree(ConvertToCustomerModal, { open: true, lead: { name: "Lead B" } }));
    await waitFor(() => expect(screen.getByLabelText("Contract Amount").value).toBe(""));
    expect(screen.getByLabelText("Company Name").value).toBe("Lead B");
    expect(screen.getByLabelText("Email").value).toBe("");
  });
});

describe("today's date", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ["payment", RecordPaymentModal, { fixedCustomer: { _id: "c1", companyName: "C" } }],
    ["claim", ExpenseFormModal, { mode: "claim" }],
  ])("%s: a form opened again the next day starts on that day", async (_name, Component, props) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 14, 10, 0) });
    const view = render(tree(Component, { ...props, open: true }));
    await waitFor(() => expect(screen.getByLabelText(/^Date/).value).toMatch(/^14 Dec 2026/));
    view.rerender(tree(Component, { ...props, open: false }));
    vi.setSystemTime(new Date(2026, 11, 15, 15, 30));
    view.rerender(tree(Component, { ...props, open: true }));
    await waitFor(() => expect(screen.getByLabelText(/^Date/).value).toMatch(/^15 Dec 2026/));
  });
});

describe("New Service on a slow or failed people list", () => {
  it("keeps what was typed while the people were still loading", async () => {
    let answer;
    listAssignees.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(tree(ServiceFormModal, { open: true }));
    await type("Title", "Clean panels");
    await act(async () => answer({ data: { data: [{ _id: "e1", name: "Ravi" }] } }));
    expect(screen.getByLabelText("Title").value).toBe("Clean panels");
  });

  it("an edit still shows its record when the people list fails", async () => {
    listAssignees.mockRejectedValue(new Error("network"));
    render(tree(ServiceFormModal, { open: true, mode: "edit", initialService: { title: "Old service", subtasks: [] } }));
    await waitFor(() => expect(screen.getByLabelText("Title").value).toBe("Old service"));
  });
});
