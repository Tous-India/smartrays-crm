import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import UserFormModal from "./UserFormModal";

vi.mock("../../../hooks/useUserDirectory", () => ({
  useUserDirectory: () => ({ users: [], isLoading: false }),
  default: () => ({ users: [], isLoading: false }),
}));
vi.mock("../../team/hooks/useTeamOptions", () => ({
  default: () => ({ teams: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock("../../team/hooks/useTeams", () => ({
  useTeams: () => ({ teams: [], isLoading: false, refetch: vi.fn() }),
  default: () => ({ teams: [], isLoading: false, refetch: vi.fn() }),
}));

/**
 * Owner, 2026-12-12: a role change resets the person's permissions to the new
 * role's defaults (server side). The edit form says so beside the Role field,
 * so the admin is not surprised that custom screens went away.
 */
describe("UserFormModal — role change note", () => {
  const user = { _id: "u1", name: "Sonia", email: "s@test.local", role: "sales_associate", isActive: true };

  it("the edit form tells the admin that changing the role resets permissions", () => {
    render(<UserFormModal open mode="edit" initialUser={user} onCancel={() => {}} onSubmit={() => {}} />);
    expect(
      screen.getByText("Changing the role resets this person's permissions to the new role's defaults.")
    ).toBeInTheDocument();
  });

  it("the create form does not show that note", () => {
    render(<UserFormModal open mode="create" onCancel={() => {}} onSubmit={() => {}} />);
    expect(screen.queryByText(/resets this person's permissions/)).not.toBeInTheDocument();
  });
});
