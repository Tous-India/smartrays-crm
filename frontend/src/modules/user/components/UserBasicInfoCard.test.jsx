import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import UserBasicInfoCard from "./UserBasicInfoCard";

vi.mock("../api/orgOptionsApi", () => ({
  getOrgOptions: vi.fn().mockRejectedValue(new Error("offline")),
  addDesignation: vi.fn(),
  addDepartment: vi.fn(),
}));

/** Owner, 2026-12-14: the user page shows the designation and department. */
describe("UserBasicInfoCard — designation and department", () => {
  it("shows the designation, the department label and the reporting manager", async () => {
    render(
      <UserBasicInfoCard
        user={{ email: "p@test.local", designation: "Sr. Executive - Service", department: "service" }}
        managerName="Mona Manager"
      />
    );

    expect(screen.getByTestId("user-designation")).toHaveTextContent("Designation: Sr. Executive - Service");
    expect(screen.getByTestId("user-department")).toHaveTextContent("Department: Services");
    expect(screen.getByText("Mona Manager")).toBeInTheDocument();
  });

  it("an existing user with no designation shows a dash; an old free-text title shows as typed", async () => {
    const { rerender } = render(<UserBasicInfoCard user={{ email: "a@test.local" }} />);
    expect(screen.getByTestId("user-designation")).toHaveTextContent("Designation: —");

    rerender(<UserBasicInfoCard user={{ email: "a@test.local", designation: "Field Technician" }} />);
    expect(screen.getByTestId("user-designation")).toHaveTextContent("Designation: Field Technician");
  });
});

// Audit, 2026-12-14: "Joined" showed when the CRM account was created, not
// the Joining Date the admin enters on the user form.
describe("UserBasicInfoCard — joined", () => {
  it("shows the joining date, not the day the account was made", () => {
    render(<UserBasicInfoCard user={{ email: "j@test.local", joiningDate: "2025-07-12T06:00:00.000Z", createdAt: "2026-12-14T10:00:00.000Z" }} />);

    expect(screen.getByTestId("user-joined")).toHaveTextContent("Joined: 12 Jul 2025");
  });

  it("shows a dash when no joining date was entered", () => {
    render(<UserBasicInfoCard user={{ email: "j@test.local", createdAt: "2026-12-14T10:00:00.000Z" }} />);

    expect(screen.getByTestId("user-joined")).toHaveTextContent("Joined: —");
  });
});

// Client, 17 Dec 2026: what was filled in on the user form shows on the user page.
describe("UserBasicInfoCard — personal details and salary", () => {
  const user = { email: "p@test.local", dateOfBirth: "1995-03-14T06:00:00.000Z", address: "12 MG Road", emergencyContactName: "Asha", emergencyContactPhone: "98100 11111", baseSalary: 142000 };

  it("shows date of birth, address and emergency contact", () => {
    render(<UserBasicInfoCard user={user} />);
    expect(screen.getByTestId("user-dob")).toHaveTextContent("14 Mar 1995");
    expect(screen.getByTestId("user-address")).toHaveTextContent("12 MG Road");
    expect(screen.getByTestId("user-emergency-contact")).toHaveTextContent("Asha · 98100 11111");
  });

  it("shows the salary only to someone allowed to see it", () => {
    const { rerender } = render(<UserBasicInfoCard user={user} />);
    expect(screen.queryByTestId("user-salary")).not.toBeInTheDocument();
    rerender(<UserBasicInfoCard user={user} canSeeSalary />);
    expect(screen.getByTestId("user-salary")).toHaveTextContent("₹1,42,000");
  });
});
