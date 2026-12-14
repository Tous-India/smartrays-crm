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
