import { Linking } from "react-native";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import CustomersScreen from "./screens/CustomersScreen";
import CustomerDetailScreen from "./screens/CustomerDetailScreen";
import CustomerEditScreen from "./screens/CustomerEditScreen";
import ContactFormScreen from "./screens/ContactFormScreen";
import { editChanges, editFormFrom, systemWarrantyAlert, systemWarrantyEnd, systemWarrantyText, validateEditForm } from "./customer.utils";
import * as sales from "./api/salesApi";
import * as customerApi from "./api/customerApi";
import { listAmc } from "../amc/api/amcApi";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";
import { hideFeedback, useFeedbackStore } from "../../feedback/feedback";

jest.mock("./api/salesApi", () => ({
  listCustomers: jest.fn(),
  getCustomer: jest.fn(),
  listCustomerContacts: jest.fn(),
  listCustomerPayments: jest.fn(),
}));
jest.mock("./api/customerApi", () => ({
  updateCustomer: jest.fn(),
  addCustomerContact: jest.fn(),
  editCustomerContact: jest.fn(),
  removeCustomerContact: jest.fn(),
}));
jest.mock("../amc/api/amcApi", () => ({ listAmc: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));
jest.mock("../survey/api/siteSurveyApi", () => ({ listSiteSurveys: jest.fn(() => Promise.resolve({ data: { data: [] } })) }));

/**
 * Customers on the phone (2026-12-11, app B3): the installed system and its
 * warranty, the AMC, editing (customers.edit) and contacts — on the web's own
 * endpoints. Panel warranty is hidden everywhere.
 */
// The first render of a screen compiles its imports; on a busy machine that can pass 5 s.
jest.setTimeout(30000);

const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
const route = { params: { customerId: "k1" } };
const DAY = 86400000;

const CUSTOMER = {
  _id: "k1",
  companyName: "Sharma Residence",
  customerStatus: "active",
  phone: "98100 12345",
  siteAddress: "Sector 5",
  installedCapacityKw: 5,
  systemDescription: "5 kW on-grid, 10 x 550 W panels",
  commissioningDate: "2024-03-15T00:00:00.000Z",
  systemWarrantyYears: 5,
  panelBrand: "Waaree",
  panelWarrantyExpiry: "2049-03-15T00:00:00.000Z",
};

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

beforeEach(() => {
  jest.clearAllMocks();
  hideFeedback();
  jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  sales.getCustomer.mockReturnValue(ok(CUSTOMER));
  sales.listCustomers.mockReturnValue(ok([CUSTOMER]));
  sales.listCustomerContacts.mockReturnValue(ok([{ _id: "p1", name: "Ramesh", phone: "98100 12345", isPrimary: true }]));
  sales.listCustomerPayments.mockReturnValue(ok({ items: [], total: 0 }));
  listAmc.mockReturnValue(ok([]));
  customerApi.updateCustomer.mockReturnValue(ok({}));
  customerApi.addCustomerContact.mockReturnValue(ok({}));
  customerApi.editCustomerContact.mockReturnValue(ok({}));
  customerApi.removeCustomerContact.mockReturnValue(ok({}));
});

afterEach(async () => {
  await cleanup();
  hideFeedback();
});

describe("system warranty (computed, never stored)", () => {
  test("end = commissioning date + years; nothing without both", () => {
    expect(systemWarrantyEnd("2024-03-15T00:00:00.000Z", 5).getFullYear()).toBe(2029);
    expect(systemWarrantyEnd("2024-03-15", 0)).toBeNull();
    expect(systemWarrantyEnd(null, 5)).toBeNull();
    expect(systemWarrantyEnd("2024-03-15", "")).toBeNull();
    expect(systemWarrantyText({ systemWarrantyYears: 1 })).toBe("1 year");
    expect(systemWarrantyText({ systemWarrantyYears: 5, commissioningDate: "2024-03-15T00:00:00.000Z" })).toMatch(/^5 years · ends \d\d Mar 2029$/);
    expect(systemWarrantyText({})).toBeNull();
  });

  test("an alert when it has ended or ends within 30 days", () => {
    const now = new Date("2029-03-01T00:00:00.000Z");
    expect(systemWarrantyAlert(CUSTOMER, now)).toEqual({ tone: "warning", label: "Warranty ends soon" });
    expect(systemWarrantyAlert(CUSTOMER, new Date("2030-01-01"))).toEqual({ tone: "danger", label: "Warranty ended" });
    expect(systemWarrantyAlert(CUSTOMER, new Date("2026-01-01"))).toBeNull();
  });

  test("the edit form sends only what changed, and never the panel warranty", () => {
    const form = editFormFrom(CUSTOMER);
    expect(editChanges(CUSTOMER, form)).toEqual({});
    expect(Object.keys(form)).not.toContain("panelWarrantyExpiry");

    const changed = { ...form, systemWarrantyYears: "10", installedCapacityKw: "", phone: " 98100 99999 ", email: "" };
    expect(editChanges(CUSTOMER, changed)).toEqual({ systemWarrantyYears: 10, installedCapacityKw: null, phone: "98100 99999" });

    const dated = { ...form, commissioningDate: new Date(2025, 0, 10) };
    expect(editChanges(CUSTOMER, dated)).toEqual({ commissioningDate: new Date(2025, 0, 10).toISOString() });
    expect(editChanges(CUSTOMER, { ...form, commissioningDate: null })).toEqual({ commissioningDate: null });
  });

  test("the form says what is wrong before anything is sent", () => {
    expect(validateEditForm({ companyName: " ", email: "nope", installedCapacityKw: "-1", systemWarrantyYears: "2.5" })).toEqual({
      companyName: "Please enter the name.",
      email: "Please enter a valid email.",
      installedCapacityKw: "Please enter a number, like 5 or 7.5.",
      systemWarrantyYears: "Whole years, from 0 to 50.",
    });
    expect(validateEditForm({ companyName: "A", systemWarrantyYears: "51" }).systemWarrantyYears).toBeTruthy();
    expect(validateEditForm({ companyName: "A", systemWarrantyYears: "50", installedCapacityKw: "7.5" })).toEqual({});
  });
});

test("a customer shows its installed system and warranty — never the panel warranty", async () => {
  signedInAs("accountant", { customers: { view: true } });
  const screen = await render(<CustomerDetailScreen navigation={navigation} route={route} />);

  await waitFor(() => expect(screen.getByTestId("customer-system")).toBeTruthy());
  expect(screen.getByText("5 kW on-grid, 10 x 550 W panels")).toBeTruthy();
  expect(screen.getByTestId("customer-warranty").props.children).toMatch(/^5 years · ends \d\d Mar 2029$/);
  expect(screen.getByTestId("customer-commissioned").props.children).toMatch(/Mar 2024/);
  expect(screen.queryByText(/2049/)).toBeNull();
  expect(screen.queryByText(/Panel warranty/i)).toBeNull();
  // Read only for the accountant (customers.view only), and no AMC section (no amc.view).
  expect(screen.queryByTestId("customer-edit")).toBeNull();
  expect(screen.queryByTestId("customer-contact-add")).toBeNull();
  expect(listAmc).not.toHaveBeenCalled();
  // Contracts and the activity log open in the CRM.
  await fireEvent.press(screen.getByTestId("customer-open-crm"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/customers/k1");
});

test("with amc.view the customer's AMC shows its state, and a tap opens it", async () => {
  signedInAs("sales_associate", { customers: { view: true, edit: true }, amc: { view: true, edit: true } });
  listAmc.mockReturnValue(
    ok([{ _id: "a1", customerId: "k1", status: "active", startDate: "2026-01-01", renewalDate: new Date(Date.now() + 10 * DAY).toISOString(), isExpiringSoon: true, amount: 6000 }])
  );
  const screen = await render(<CustomerDetailScreen navigation={navigation} route={route} />);

  await waitFor(() => expect(screen.getByTestId("customer-amc-a1")).toBeTruthy());
  expect(listAmc).toHaveBeenCalledWith({ customerId: "k1" });
  expect(screen.getByText("AMC: Ends soon")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("customer-amc-a1"));
  expect(navigation.navigate).toHaveBeenCalledWith("AmcDetail", { amcId: "a1" });

  // customers.edit: edit the customer, add or change a contact.
  await fireEvent.press(screen.getByTestId("customer-edit"));
  expect(navigation.navigate).toHaveBeenCalledWith("CustomerEdit", { customerId: "k1" });
  await fireEvent.press(screen.getByTestId("customer-contact-add"));
  expect(navigation.navigate).toHaveBeenCalledWith("ContactForm", { customerId: "k1" });
  await fireEvent.press(screen.getByTestId("customer-contact-edit-p1"));
  expect(navigation.navigate).toHaveBeenCalledWith("ContactForm", { customerId: "k1", contact: expect.objectContaining({ _id: "p1" }) });
});

test("no AMC: says so", async () => {
  signedInAs("manager", { customers: { view: true }, amc: { view: true } });
  const screen = await render(<CustomerDetailScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(screen.getByText("No AMC for this customer.")).toBeTruthy());
  expect(screen.queryByTestId("customer-amc-state")).toBeNull();
});

test("edit: shows the warranty end as it is typed, and saves only the changes", async () => {
  const screen = await render(<CustomerEditScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(screen.getByTestId("edit-systemWarrantyYears")).toBeTruthy());
  expect(screen.getByTestId("edit-warranty-end").props.children).toMatch(/^Warranty ends on \d\d Mar 2029$/);
  expect(screen.queryByText(/Panel warranty/i)).toBeNull();

  await fireEvent.changeText(screen.getByTestId("edit-systemWarrantyYears"), "10");
  expect(screen.getByTestId("edit-warranty-end").props.children).toMatch(/Mar 2034$/);
  await fireEvent.changeText(screen.getByTestId("edit-systemDescription"), "6 kW hybrid");
  await fireEvent.press(screen.getByTestId("customer-edit-save"));

  await waitFor(() => expect(customerApi.updateCustomer).toHaveBeenCalledWith("k1", { systemWarrantyYears: 10, systemDescription: "6 kW hybrid" }));
  expect(navigation.goBack).toHaveBeenCalled();
});

test("edit: a wrong value is explained and nothing is sent; the server's refusal is shown", async () => {
  const screen = await render(<CustomerEditScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(screen.getByTestId("edit-companyName")).toBeTruthy());
  await fireEvent.changeText(screen.getByTestId("edit-companyName"), "");
  await fireEvent.press(screen.getByTestId("customer-edit-save"));
  expect(screen.getByText("Please enter the name.")).toBeTruthy();
  expect(customerApi.updateCustomer).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByTestId("edit-companyName"), "Sharma House");
  const refusal = new Error("Forbidden");
  refusal.response = { status: 403, data: { message: "You do not have permission to edit customers" } };
  customerApi.updateCustomer.mockImplementation(() => Promise.reject(refusal));
  await fireEvent.press(screen.getByTestId("customer-edit-save"));
  await waitFor(() => expect(screen.getByText("You do not have permission to edit customers")).toBeTruthy());
  expect(navigation.goBack).not.toHaveBeenCalled();
});

test("edit: making a customer inactive asks first and says what it does", async () => {
  const screen = await render(<CustomerEditScreen navigation={navigation} route={route} />);
  await waitFor(() => expect(screen.getByTestId("customer-make-inactive")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("customer-make-inactive"));
  expect(customerApi.updateCustomer).not.toHaveBeenCalled();
  expect(screen.getByText("This completes every active project for this customer.")).toBeTruthy();

  sales.getCustomer.mockReturnValue(ok({ ...CUSTOMER, customerStatus: "inactive" }));
  await fireEvent.press(screen.getByTestId("customer-inactive-confirm-yes"));
  await waitFor(() => expect(customerApi.updateCustomer).toHaveBeenCalledWith("k1", { customerStatus: "inactive" }));
  await waitFor(() => expect(screen.getByTestId("customer-make-active")).toBeTruthy());
  expect(useFeedbackStore.getState().current).toMatchObject({ kind: "done", message: "Customer is inactive" });

  await fireEvent.press(screen.getByTestId("customer-make-active"));
  await waitFor(() => expect(customerApi.updateCustomer).toHaveBeenLastCalledWith("k1", { customerStatus: "active" }));
});

test("contact: add needs a name; then it is saved", async () => {
  const screen = await render(<ContactFormScreen navigation={navigation} route={{ params: { customerId: "k1" } }} />);
  await fireEvent.press(screen.getByTestId("contact-save"));
  expect(screen.getByText("Please enter the name.")).toBeTruthy();
  expect(customerApi.addCustomerContact).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByTestId("contact-name"), " Sunita ");
  await fireEvent.changeText(screen.getByTestId("contact-phone"), "98111 22222");
  await fireEvent(screen.getByTestId("contact-primary"), "valueChange", true);
  await fireEvent.press(screen.getByTestId("contact-save"));
  await waitFor(() =>
    expect(customerApi.addCustomerContact).toHaveBeenCalledWith("k1", { name: "Sunita", phone: "98111 22222", designation: "", email: null, isPrimary: true })
  );
  expect(navigation.goBack).toHaveBeenCalled();
});

test("contact: change one, or remove it after asking", async () => {
  const contact = { _id: "p1", name: "Ramesh", phone: "98100 12345", designation: "Owner", isPrimary: true };
  const screen = await render(<ContactFormScreen navigation={navigation} route={{ params: { customerId: "k1", contact } }} />);
  expect(screen.getByTestId("contact-name").props.value).toBe("Ramesh");

  await fireEvent.changeText(screen.getByTestId("contact-designation"), "Site in-charge");
  await fireEvent.press(screen.getByTestId("contact-save"));
  await waitFor(() =>
    expect(customerApi.editCustomerContact).toHaveBeenCalledWith("k1", "p1", { name: "Ramesh", phone: "98100 12345", designation: "Site in-charge", email: null, isPrimary: true })
  );

  await fireEvent.press(screen.getByTestId("contact-remove"));
  expect(customerApi.removeCustomerContact).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("contact-remove-confirm-yes"));
  await waitFor(() => expect(customerApi.removeCustomerContact).toHaveBeenCalledWith("k1", "p1"));
});

test("customers list: adding a customer opens the CRM, only with customers.create", async () => {
  signedInAs("sales_associate", { customers: { view: true, create: true } });
  const screen = await render(<CustomersScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByTestId("customer-row-k1")).toBeTruthy());
  await waitFor(() => expect(screen.getByTestId("customers-add-crm")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("customers-add-crm"));
  expect(Linking.openURL).toHaveBeenCalledWith("https://web.test/customers");
  await cleanup();

  signedInAs("accountant", { customers: { view: true } });
  const readOnly = await render(<CustomersScreen navigation={navigation} />);
  await waitFor(() => expect(readOnly.getByTestId("customer-row-k1")).toBeTruthy());
  expect(readOnly.queryByTestId("customers-add-crm")).toBeNull();
});
