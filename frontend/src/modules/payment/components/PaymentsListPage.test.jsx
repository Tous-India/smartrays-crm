import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import dayjs from "dayjs";
import { MemoryRouter } from "react-router-dom";
import PaymentsListPage from "./PaymentsListPage";
import useSessionStore from "../../../store/sessionStore";
import * as paymentApi from "../api/paymentApi";
import * as projectApi from "../../project/api/projectApi";
import * as customerApi from "../../customer/api/customerApi";

vi.mock("antd", async (importOriginal) => {
  const actual = await importOriginal();
  // Components read `message` via `App.useApp()` (§7.28 message-rendering
  // fix — the static import silently fails to render under React 19), not
  // the static export, so the mock has to intercept the hook too.
  const mockMessage = { success: vi.fn(), error: vi.fn() };
  actual.App.useApp = () => ({ message: mockMessage });
  return { ...actual, message: mockMessage };
});

vi.mock("../api/paymentApi", () => ({
  listPayments: vi.fn(),
  createPayment: vi.fn(),
  updatePayment: vi.fn(),
  deletePayment: vi.fn(),
  getPaymentAuditLog: vi.fn(),
}));

vi.mock("../../customer/api/customerApi", () => ({
  listCustomers: vi.fn(),
  // §7.70 — picking a customer in the modal now loads that customer's
  // contacts for the Contact picker.
  listContacts: vi.fn(),
  listCustomerPayments: vi.fn(),
}));

vi.mock("../../project/api/projectApi", () => ({ listProjects: vi.fn(() => Promise.resolve({ data: { data: [] } })) }));

vi.mock("../../../services/userDirectoryApi", () => ({
  fetchUserDropdown: vi.fn(),
}));

const { fetchUserDropdown } = await import("../../../services/userDirectoryApi");
const { message } = await import("antd");

const SAMPLE_PAYMENTS = [
  {
    _id: "pay-1",
    date: "2026-07-10T00:00:00.000Z",
    customerId: "cust-1",
    manualClientName: null,
    amount: 5000,
    notes: "First installment",
    paymentMode: "bank_transfer",
    referenceNo: "UTR55",
    hasProof: true,
    proofUrl: "https://signed.test/pay-1.pdf",
    recordedBy: "user-1",
    collectedBy: "user-2",
  },
  {
    _id: "pay-2",
    date: "2026-07-05T00:00:00.000Z",
    customerId: null,
    manualClientName: "Walk-in Client",
    amount: 1500,
    notes: null,
    recordedBy: "user-1",
    collectedBy: null,
  },
];

async function pickMethod(name = "Cash") {
  await userEvent.click(screen.getByLabelText("Payment method"));
  await userEvent.click(await screen.findByTitle(name));
}

function renderPage() {
  return render(
    <MemoryRouter>
      <PaymentsListPage />
    </MemoryRouter>
  );
}

describe("PaymentsListPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentApi.listPayments.mockResolvedValue({
      data: { data: { items: SAMPLE_PAYMENTS, total: 2, page: 1, limit: 20 } },
    });
    customerApi.listCustomers.mockResolvedValue({
      data: { data: [{ _id: "cust-1", companyName: "Acme Corp" }] },
    });
    customerApi.listContacts.mockResolvedValue({ data: { data: [] } });
    fetchUserDropdown.mockResolvedValue({
      data: { data: [{ _id: "user-1", name: "Vinay" }, { _id: "user-2", name: "Sam Sales" }] },
    });
    paymentApi.getPaymentAuditLog.mockResolvedValue({ data: { data: [] } });
    useSessionStore.setState({
      user: { _id: "admin-1", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });
  });

  it("renders the fetched payments with resolved customer/recorded-by/collected-by names, paginated", async () => {
    renderPage();

    expect(await screen.findByText("Acme Corp")).toBeInTheDocument();
    expect(screen.getByText("Walk-in Client")).toBeInTheDocument();
    expect(screen.getByText("₹5,000")).toBeInTheDocument();
    expect(screen.getAllByText("Vinay")).toHaveLength(2);
    // Only the first row has collectedBy set — resolves to "Sam Sales";
    // the second row (collectedBy: null) shows "—" rather than blank or
    // a raw id.
    expect(screen.getByText("Sam Sales")).toBeInTheDocument();

    await waitFor(() => {
      expect(paymentApi.listPayments).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, limit: 20 })
      );
    });
  });

  it("shows the method, reference and a proof link; an older payment without them still shows", async () => {
    renderPage();
    const row = (await screen.findByText("Acme Corp")).closest("tr");
    expect(row).toHaveTextContent("Bank transfer");
    expect(row).toHaveTextContent("UTR55");
    const link = within(row).getByRole("link", { name: "View proof" });
    expect(link).toHaveAttribute("href", "https://signed.test/pay-1.pdf");
    expect(link).toHaveAttribute("target", "_blank");
    const old = screen.getByText("Walk-in Client").closest("tr");
    expect(old).toHaveTextContent("₹1,500");
    expect(within(old).queryByRole("link", { name: "View proof" })).not.toBeInTheDocument();
  });

  it("displays each payment's date AND time, not just the date", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    // SAMPLE_PAYMENTS' first row is "2026-07-10T00:00:00.000Z" — asserting
    // via dayjs's own formatting (not a hardcoded string) so this test
    // doesn't depend on which timezone it runs in, matching how the app
    // itself renders it (`PaymentsTable.jsx`'s `dayjs(value).format(...)`).
    const expectedText = dayjs("2026-07-10T00:00:00.000Z").format("DD MMM YYYY, h:mm A");
    expect(screen.getByText(expectedText)).toBeInTheDocument();
  });

  it("defaults to Today and requests a from/to range covering just today", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    const now = new Date();
    const expectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    expect(paymentApi.listPayments).toHaveBeenCalledWith(
      expect.objectContaining({ from: expectedDate, to: expectedDate })
    );
  });

  it("re-fetches with an empty range when All Time is selected", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByText("All Time"));

    await waitFor(() => {
      expect(paymentApi.listPayments).toHaveBeenLastCalledWith(
        expect.objectContaining({ from: "", to: "", page: 1 })
      );
    });
  });

  it("re-fetches with today's date as both from and to when Today is selected", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByText("Today"));

    const now = new Date();
    const expectedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    await waitFor(() => {
      expect(paymentApi.listPayments).toHaveBeenLastCalledWith(
        expect.objectContaining({ from: expectedDate, to: expectedDate })
      );
    });
  });

  it("computes an April-March financial year range when Financial Year is selected", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByText("Financial Year"));

    await waitFor(() => {
      const lastCall = paymentApi.listPayments.mock.calls.at(-1)[0];
      expect(lastCall.from).toMatch(/-04-01$/);
      expect(lastCall.to).toMatch(/-03-31$/);
    });
  });

  it("resets to page 1 when switching filters", async () => {
    paymentApi.listPayments.mockResolvedValue({
      data: { data: { items: SAMPLE_PAYMENTS, total: 50, page: 1, limit: 20 } },
    });
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByText("2"));
    await waitFor(() => {
      expect(paymentApi.listPayments).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    });

    await userEvent.click(screen.getByText("All Time"));
    await waitFor(() => {
      expect(paymentApi.listPayments).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
    });
  });

  describe("Record Payment modal", () => {
    it("searches customers as-you-type, saves with the right payload, and refreshes the table", async () => {
      paymentApi.createPayment.mockResolvedValue({ data: { data: { _id: "new-payment" } } });

      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));

      const customerSearch = await screen.findByLabelText("Customer");
      await userEvent.type(customerSearch, "Acme");

      await waitFor(() => {
        expect(customerApi.listCustomers).toHaveBeenCalledWith(
          expect.objectContaining({ search: "Acme" })
        );
      });

      await userEvent.click(await screen.findByTitle("Acme Corp"));

      const amountInput = screen.getByLabelText("Amount");
      await userEvent.type(amountInput, "2500");
      await pickMethod();

      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(paymentApi.createPayment).toHaveBeenCalledWith(
          expect.objectContaining({ customerId: "cust-1", amount: 2500, paymentMode: "cash" }),
          { requestKey: expect.any(String) }
        );
      });
      await waitFor(() => {
        expect(message.success).toHaveBeenCalledWith("Payment recorded");
      });
      // Called once on mount, once after the save-triggered refetch.
      await waitFor(() => {
        expect(paymentApi.listPayments).toHaveBeenCalledTimes(2);
      });
    });

    it("lays the fields out in reading order — Customer | Project, Amount | Date, Method | Reference, Contact | Collected By, Proof, Notes — which is also the Tab order", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
      await screen.findByLabelText("Customer");

      const dialog = screen.getByRole("dialog");
      const labels = [...dialog.querySelectorAll(".ant-form-item-label label")].map((label) => label.textContent.trim());
      expect(labels).toEqual([
        "Customer", "Project (optional)", "Amount", "Date", "Payment method", "Reference no.", "Contact", "Collected By", "Upload proof (optional)", "Notes",
      ]);

      // The two pairs share a row each: same Row, two half Cols.
      // Form.Item renders its own `.ant-row` internally; the grid rows are the others.
      const rows = [...dialog.querySelectorAll(".ant-row:not(.ant-form-item-row)")].map((row) =>
        [...row.querySelectorAll(":scope > .ant-col .ant-form-item-label label")].map((label) => label.textContent.trim())
      );
      expect(rows).toEqual([
        ["Customer", "Project (optional)"],
        ["Amount", "Date"],
        ["Payment method", "Reference no."],
        ["Contact", "Collected By"],
      ]);
      expect(dialog.querySelector(".ant-form-item-required")).toBeInTheDocument();
    });

    it("populates Collected By from the same user directory and includes the selection in the saved payload", async () => {
      paymentApi.createPayment.mockResolvedValue({ data: { data: { _id: "new-payment" } } });

      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));

      const customerSearch = await screen.findByLabelText("Customer");
      await userEvent.type(customerSearch, "Acme");
      await waitFor(() => expect(customerApi.listCustomers).toHaveBeenCalled());
      await userEvent.click(await screen.findByTitle("Acme Corp"));

      await userEvent.type(screen.getByLabelText("Amount"), "2500");

      await pickMethod();

      await userEvent.click(screen.getByLabelText("Collected By"));
      await userEvent.click(await screen.findByTitle("Sam Sales"));

      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(paymentApi.createPayment).toHaveBeenCalledWith(
          expect.objectContaining({ collectedBy: "user-2" }),
          expect.anything()
        );
      });
    });

    it("requires a customer and an amount before saving", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
      await userEvent.click(await screen.findByRole("button", { name: "Save" }));

      expect(await screen.findByText("Select a customer")).toBeInTheDocument();
      expect(screen.getByText("Amount is required")).toBeInTheDocument();
      expect(screen.getByText("Pick how it was paid")).toBeInTheDocument();
      expect(paymentApi.createPayment).not.toHaveBeenCalled();
    });

    // Owner, 15 Dec 2026.
    it("offers only the picked customer's projects, with what is pending, and sends the choice", async () => {
      projectApi.listProjects.mockResolvedValue({ data: { data: [{ _id: "p-1", name: "10 kW rooftop", baseAmount: 100000, money: { pending: 48900 } }] } });
      paymentApi.createPayment.mockResolvedValue({ data: { data: { _id: "n" } } });
      renderPage();
      await screen.findByText("Acme Corp");
      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
      await userEvent.type(await screen.findByLabelText("Customer"), "Acme");
      await userEvent.click(await screen.findByTitle("Acme Corp"));
      await waitFor(() => expect(projectApi.listProjects).toHaveBeenCalledWith({ customerId: "cust-1" }));

      await userEvent.click(screen.getByLabelText("Project (optional)"));
      await userEvent.click(await screen.findByTitle("10 kW rooftop (₹48,900 pending)"));
      await userEvent.type(screen.getByLabelText("Amount"), "900");
      await pickMethod("Cheque");
      await userEvent.type(screen.getByLabelText("Reference no."), "000123");
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(paymentApi.createPayment).toHaveBeenCalledWith(
          expect.objectContaining({ projectId: "p-1", paymentMode: "cheque", referenceNo: "000123" }),
          expect.anything()
        )
      );
    }, 60000);

    it("refuses a wrong or too large proof file before sending", async () => {
      renderPage();
      await screen.findByText("Acme Corp");
      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
      const input = await screen.findByTestId("proof-input");
      const user = userEvent.setup({ applyAccept: false });

      await user.upload(input, new File(["x"], "notes.txt", { type: "text/plain" }));
      expect(await screen.findByText("Choose a photo (JPG, PNG or WebP) or a PDF.")).toBeInTheDocument();
      const big = new File(["x"], "big.pdf", { type: "application/pdf" });
      Object.defineProperty(big, "size", { value: 4 * 1024 * 1024 + 1 });
      await user.upload(input, big);
      expect(await screen.findByText("The proof is too big. Choose a file under 4 MB.")).toBeInTheDocument();
      await user.upload(input, new File(["x"], "ok.pdf", { type: "application/pdf" }));
      expect(await screen.findByText("ok.pdf")).toBeInTheDocument();
    }, 60000);

    it("keeps the form and shows the server's words when refused; the same entry again keeps its key", async () => {
      paymentApi.createPayment
        .mockRejectedValueOnce({ response: { data: { message: "Only ₹100 is pending on this project." } } })
        .mockResolvedValueOnce({ data: { data: { _id: "n" } } });
      renderPage();
      await screen.findByText("Acme Corp");
      await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
      await userEvent.type(await screen.findByLabelText("Customer"), "Acme");
      await userEvent.click(await screen.findByTitle("Acme Corp"));
      await userEvent.type(screen.getByLabelText("Amount"), "900");
      await pickMethod();
      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(message.error).toHaveBeenCalledWith("Only ₹100 is pending on this project."));
      expect(screen.getByLabelText("Amount")).toHaveValue("900");

      await userEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(paymentApi.createPayment).toHaveBeenCalledTimes(2));
      const [first, second] = paymentApi.createPayment.mock.calls.map((call) => call[1].requestKey);
      expect(second).toBe(first);
    }, 60000);
  });

  describe("permission gating", () => {
    it("hides Record Payment for a role with no payments.create grant", async () => {
      useSessionStore.setState({
        user: { _id: "manager-1", role: "manager", permissions: { payments: { view: true } } },
        isAuthenticated: true,
        isLoading: false,
      });

      renderPage();
      await screen.findByText("Acme Corp");

      expect(screen.queryByRole("button", { name: /Record payment/ })).not.toBeInTheDocument();
    });

    it("shows a 403 result instead of the table for a role with no payments.view grant", async () => {
      useSessionStore.setState({
        user: { _id: "employee-1", role: "employee", permissions: {} },
        isAuthenticated: true,
        isLoading: false,
      });

      renderPage();

      expect(await screen.findByText("Not authorized")).toBeInTheDocument();
      expect(paymentApi.listPayments).not.toHaveBeenCalled();
    });

    it("hides Edit/Delete actions (but not View History) for a role with only payments.view", async () => {
      useSessionStore.setState({
        user: { _id: "viewer-1", role: "manager", permissions: { payments: { view: true } } },
        isAuthenticated: true,
        isLoading: false,
      });

      renderPage();
      await screen.findByText("Acme Corp");

      expect(screen.queryByRole("button", { name: "Edit Payment" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Delete Payment" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "View History" }).length).toBeGreaterThan(0);
    });
  });

  describe("Edit Payment modal", () => {
    it("is pre-filled with the payment's current values", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      const editButtons = screen.getAllByRole("button", { name: "Edit Payment" });
      await userEvent.click(editButtons[0]);

      expect(await screen.findByRole("dialog", { name: "Edit Payment" })).toBeInTheDocument();
      expect(screen.getByLabelText("Amount")).toHaveValue("5000");
      expect(screen.getByLabelText("Notes")).toHaveValue("First installment");
    });

    it("requires a reason before allowing submit", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "Edit Payment" })[0]);
      await screen.findByRole("dialog", { name: "Edit Payment" });

      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      expect(await screen.findByText("A reason is required to edit a payment")).toBeInTheDocument();
      expect(paymentApi.updatePayment).not.toHaveBeenCalled();
    });

    it("saves the update with the reason and refreshes the table", async () => {
      paymentApi.updatePayment.mockResolvedValue({ data: { data: { _id: "pay-1" } } });

      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "Edit Payment" })[0]);
      await screen.findByRole("dialog", { name: "Edit Payment" });

      await userEvent.clear(screen.getByLabelText("Amount"));
      await userEvent.type(screen.getByLabelText("Amount"), "6000");
      await userEvent.type(screen.getByLabelText("Reason for edit"), "Client paid an extra installment");

      await userEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(paymentApi.updatePayment).toHaveBeenCalledWith(
          "pay-1",
          expect.objectContaining({ amount: 6000, reason: "Client paid an extra installment" })
        );
      });
      expect(message.success).toHaveBeenCalledWith("Payment updated");
    });
  });

  // Owner, 15 Dec 2026: a warning, not a block.
  describe("editing above what the project has pending", () => {
    const refusal = (message, canConfirm) => ({ response: { status: 409, data: { message, errors: [{ code: "OVER_PENDING", canConfirm, pending: 5500 }] } } });

    async function editTo(amount) {
      renderPage();
      await screen.findByText("Acme Corp");
      await userEvent.click(screen.getAllByRole("button", { name: "Edit Payment" })[0]);
      const dialog = await screen.findByRole("dialog", { name: "Edit Payment" });
      await userEvent.clear(screen.getByLabelText("Amount"));
      await userEvent.type(screen.getByLabelText("Amount"), amount);
      await userEvent.type(screen.getByLabelText("Reason for edit"), "Wrong amount");
      await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
      return dialog;
    }

    it("warns, keeps the form, and saves once the admin confirms", async () => {
      paymentApi.updatePayment
        .mockRejectedValueOnce(refusal("More than pending ₹5,500 — save anyway?", true))
        .mockResolvedValueOnce({ data: { data: { _id: "pay-1" } } });
      const dialog = await editTo("6000");

      expect(await within(dialog).findByText("More than pending ₹5,500 — save anyway?")).toBeInTheDocument();
      expect(screen.getByLabelText("Reason for edit")).toHaveValue("Wrong amount");
      expect(paymentApi.updatePayment.mock.calls[0][1]).not.toHaveProperty("confirmOverPending");

      await userEvent.click(within(dialog).getByRole("button", { name: "Save anyway" }));
      await waitFor(() =>
        expect(paymentApi.updatePayment).toHaveBeenLastCalledWith("pay-1", expect.objectContaining({ amount: 6000, confirmOverPending: true }))
      );
      expect(message.success).toHaveBeenCalledWith("Payment updated");
    }, 60000);

    it("a new amount clears the warning; someone who is not the admin gets no Save anyway", async () => {
      paymentApi.updatePayment.mockRejectedValueOnce(refusal("More than pending ₹5,500. Ask an admin to save it.", false));
      const dialog = await editTo("6000");

      expect(await within(dialog).findByText("More than pending ₹5,500. Ask an admin to save it.")).toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Save anyway" })).not.toBeInTheDocument();
      await userEvent.type(screen.getByLabelText("Amount"), "0");
      expect(within(dialog).queryByText(/More than pending/)).not.toBeInTheDocument();
    }, 60000);
  });

  describe("Delete Payment modal", () => {
    it("requires a reason before allowing submit", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "Delete Payment" })[0]);
      await screen.findByRole("dialog", { name: "Delete Payment" });

      await userEvent.click(screen.getByRole("button", { name: "Delete" }));

      expect(await screen.findByText("A reason is required to delete a payment")).toBeInTheDocument();
      expect(paymentApi.deletePayment).not.toHaveBeenCalled();
    });

    it("deletes with the reason and removes the payment from the table after refetch", async () => {
      paymentApi.deletePayment.mockResolvedValue({ data: {} });
      // After the delete, the list refetch reflects the row's removal.
      paymentApi.listPayments
        .mockResolvedValueOnce({
          data: { data: { items: SAMPLE_PAYMENTS, total: 2, page: 1, limit: 20 } },
        })
        .mockResolvedValueOnce({
          data: { data: { items: [SAMPLE_PAYMENTS[1]], total: 1, page: 1, limit: 20 } },
        });

      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "Delete Payment" })[0]);
      await screen.findByRole("dialog", { name: "Delete Payment" });

      await userEvent.type(screen.getByLabelText("Reason for deletion"), "Duplicate entry");
      await userEvent.click(screen.getByRole("button", { name: "Delete" }));

      await waitFor(() => {
        expect(paymentApi.deletePayment).toHaveBeenCalledWith("pay-1", "Duplicate entry");
      });
      expect(message.success).toHaveBeenCalledWith("Payment deleted");
      await waitFor(() => {
        expect(screen.queryByText("Acme Corp")).not.toBeInTheDocument();
      });
    });
  });

  describe("View History modal", () => {
    it("fetches and displays the audit log for the selected payment", async () => {
      paymentApi.getPaymentAuditLog.mockResolvedValue({
        data: {
          data: [
            {
              action: "edited",
              reason: "Fixed a typo in the amount",
              changedBy: "user-1",
              createdAt: "2026-07-11T00:00:00.000Z",
              previousValues: { amount: 4000, notes: "old note" },
            },
          ],
        },
      });

      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "View History" })[0]);

      await waitFor(() => {
        expect(paymentApi.getPaymentAuditLog).toHaveBeenCalledWith("pay-1");
      });
      expect(await screen.findByText(/Fixed a typo in the amount/)).toBeInTheDocument();
      expect(screen.getByText("Edited")).toBeInTheDocument();
    });

    it("shows an empty state when there's no history yet", async () => {
      renderPage();
      await screen.findByText("Acme Corp");

      await userEvent.click(screen.getAllByRole("button", { name: "View History" })[0]);

      expect(await screen.findByText("No edits or deletions yet")).toBeInTheDocument();
    });
  });
});

/**
 * §7.70 — contact link, and the two Select-value bugs this build exists to
 * avoid. Each of these fails if the fix is removed:
 *   - the Contact column reads the write-time snapshot;
 *   - picking a customer loads THAT customer's contacts into the picker;
 *   - Collected By shows the current user's NAME, which means the value was
 *     set only after the user list resolved.
 */
describe("PaymentsListPage — contact link (§7.70)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentApi.listPayments.mockResolvedValue({
      data: {
        data: {
          items: [
            { ...SAMPLE_PAYMENTS[0], contactId: "contact-1", contactName: "Ramesh Kumar" },
            { ...SAMPLE_PAYMENTS[1], contactId: null, contactName: null },
          ],
          total: 2,
          page: 1,
          limit: 20,
        },
      },
    });
    customerApi.listCustomers.mockResolvedValue({
      data: { data: [{ _id: "cust-1", companyName: "Acme Corp" }] },
    });
    customerApi.listContacts.mockResolvedValue({
      data: { data: [{ _id: "contact-1", name: "Ramesh Kumar" }, { _id: "contact-2", name: "Sunita Rao" }] },
    });
    fetchUserDropdown.mockResolvedValue({
      data: { data: [{ _id: "user-1", name: "Vinay" }, { _id: "user-2", name: "Sam Sales" }] },
    });
    paymentApi.getPaymentAuditLog.mockResolvedValue({ data: { data: [] } });
    paymentApi.createPayment.mockResolvedValue({ data: { data: { _id: "new-payment" } } });
    // The recording user IS in the directory this time — that is the case
    // where Collected By must default to them, by name.
    useSessionStore.setState({
      user: { _id: "user-1", name: "Vinay", role: "admin", permissions: {} },
      isAuthenticated: true,
      isLoading: false,
    });
  });

  it("shows the snapshotted contact name in a Contact column, and a dash when there is none", async () => {
    renderPage();

    expect(await screen.findByRole("columnheader", { name: "Contact" })).toBeInTheDocument();
    expect(screen.getByText("Ramesh Kumar")).toBeInTheDocument();

    const walkIn = screen.getByText("Walk-in Client").closest("tr");
    expect(within(walkIn).getAllByText("—").length).toBeGreaterThan(0);
  });

  it("loads the picked customer's contacts into the Contact picker and sends contactId", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
    await userEvent.type(await screen.findByLabelText("Customer"), "Acme");
    await userEvent.click(await screen.findByTitle("Acme Corp"));

    await waitFor(() => expect(customerApi.listContacts).toHaveBeenCalledWith("cust-1"));

    await userEvent.click(screen.getByLabelText("Contact"));
    await userEvent.click(await screen.findByTitle("Sunita Rao"));
    await userEvent.type(screen.getByLabelText("Amount"), "900");
    await pickMethod();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(paymentApi.createPayment).toHaveBeenCalledWith(
        expect.objectContaining({ customerId: "cust-1", contactId: "contact-2", amount: 900 }),
        expect.anything()
      );
    });
  });

  it("is recordable for a customer with zero contacts — contactId is null", async () => {
    customerApi.listContacts.mockResolvedValue({ data: { data: [] } });

    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));
    await userEvent.type(await screen.findByLabelText("Customer"), "Acme");
    await userEvent.click(await screen.findByTitle("Acme Corp"));
    await userEvent.type(screen.getByLabelText("Amount"), "900");
    await pickMethod();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(paymentApi.createPayment).toHaveBeenCalledWith(expect.objectContaining({ contactId: null }), expect.anything());
    });
  });

  it("defaults Collected By to the recording user BY NAME — set after the user list resolved", async () => {
    renderPage();
    await screen.findByText("Acme Corp");

    await userEvent.click(screen.getByRole("button", { name: /Record payment/ }));

    // The rendered label, not a raw id and not blank: the reverted first
    // attempt set the id before the options existed and showed nothing.
    const collectedBy = await screen.findByLabelText("Collected By");
    await waitFor(() => {
      expect(collectedBy.closest(".ant-select")).toHaveTextContent("Vinay");
    });

    await userEvent.type(await screen.findByLabelText("Customer"), "Acme");
    await userEvent.click(await screen.findByTitle("Acme Corp"));
    await userEvent.type(screen.getByLabelText("Amount"), "900");
    await pickMethod();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(paymentApi.createPayment).toHaveBeenCalledWith(expect.objectContaining({ collectedBy: "user-1" }), expect.anything());
    });
  });
});
