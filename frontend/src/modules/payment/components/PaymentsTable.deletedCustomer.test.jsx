import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PaymentsTable from "./PaymentsTable";

/**
 * 18 Dec 2026: a payment of a deleted customer still lists, with the name the
 * server marks "(Customer deleted)" — the customer list no longer holds it.
 */
describe("a payment whose customer was deleted", () => {
  it("shows the server's name for it, marked deleted", () => {
    render(
      <PaymentsTable
        payments={[{ _id: "p1", date: "2026-12-11", amount: 5000, customerId: "gone-1", customerName: "Repro Test Co (Customer deleted)", paymentMode: "upi" }]}
        isLoading={false}
        total={1}
        page={1}
        pageSize={20}
        onPageChange={vi.fn()}
        customerNameById={new Map([["live-1", "Sharma Residence"]])}
        userNameById={new Map()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onViewHistory={vi.fn()}
      />
    );
    expect(screen.getByText("Repro Test Co (Customer deleted)")).toBeInTheDocument();
  });
});
