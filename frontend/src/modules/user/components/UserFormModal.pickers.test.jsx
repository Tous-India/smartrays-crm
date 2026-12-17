import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import UserFormModal from "./UserFormModal";
import useSessionStore from "../../../store/sessionStore";
import { listTeamOptions } from "../../team/api/teamApi";
import { fetchUserDropdown } from "../../../services/userDirectoryApi";
import { getOrgOptions } from "../api/orgOptionsApi";

/**
 * Client, 15 Dec 2026: "the Team dropdown is empty", with no reason shown.
 * Every picker on the user form now says when it could not load (with a
 * retry), and an empty Team list says so and offers to create one.
 */
vi.mock("../../team/api/teamApi", () => ({ listTeamOptions: vi.fn() }));
vi.mock("../../../services/userDirectoryApi", () => ({ fetchUserDropdown: vi.fn() }));
vi.mock("../api/orgOptionsApi", () => ({ getOrgOptions: vi.fn(), addDesignation: vi.fn(), addDepartment: vi.fn() }));

const ok = (data) => ({ data: { data } });
const TEAMS = [{ _id: "t1", name: "Sales North", type: "Sales", headManagerId: "m1" }, { _id: "t2", name: "Accounts", headManagerId: "m2" }];
const PEOPLE = [{ _id: "m1", name: "Mona Manager", role: "manager" }, { _id: "m2", name: "Amit Admin", role: "admin" }];
const ORG = { designations: [{ value: "Site Lead", label: "Site Lead" }], departments: [{ value: "drone", label: "Drone Survey" }] };

const form = (props = {}) => (
  <MemoryRouter>
    <UserFormModal open mode="create" onCancel={vi.fn()} onSubmit={vi.fn()} {...props} />
  </MemoryRouter>
);
const openPicker = async (label) => userEvent.click(within(await screen.findByRole("dialog")).getByLabelText(label));
const shown = (label) => screen.getByLabelText(label).closest(".ant-select").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  useSessionStore.setState({ user: { _id: "a", role: "admin" }, isAuthenticated: true, isLoading: false });
  listTeamOptions.mockResolvedValue(ok(TEAMS));
  fetchUserDropdown.mockResolvedValue(ok(PEOPLE));
  getOrgOptions.mockResolvedValue(ok(ORG));
});

describe("Team picker", () => {
  it("lists every team from /teams/options and fills the Reporting Manager", async () => {
    render(form());
    await openPicker("Team");
    await userEvent.click(await screen.findByTitle("Sales North (Sales)"));
    expect(shown("Reporting Manager")).toBe("Mona Manager");
    expect(shown("Team")).toContain("Sales North (Sales)");
  });

  it("says it could not load, and Retry brings the list", async () => {
    listTeamOptions.mockRejectedValueOnce(new Error("network"));
    render(form());
    await openPicker("Team");
    expect(await screen.findByText("Couldn't load teams")).toBeInTheDocument();
    expect(screen.queryByText(/No teams yet/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByTitle("Accounts")).toBeInTheDocument();
  });

  it("says there are no teams yet, with a way to create one", async () => {
    listTeamOptions.mockResolvedValue(ok([]));
    render(form());
    await openPicker("Team");
    expect(await screen.findByText("No teams yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create team" })).toHaveAttribute("href", "/settings/teams");
  });

  it("says it is loading, not empty, while the list is on its way", async () => {
    listTeamOptions.mockReturnValue(new Promise(() => {}));
    render(form());
    await openPicker("Team");
    expect(await screen.findByText("Loading…")).toBeInTheDocument();
  });

  it("is on Edit User too, showing the team of the person's manager", async () => {
    render(form({ mode: "edit", initialUser: { _id: "u", name: "Ravi", email: "r@test.local", role: "employee", managerId: "m2" } }));
    await waitFor(() => expect(shown("Team")).toBe("Accounts"));
    await openPicker("Team");
    await userEvent.click(await screen.findByTitle("Sales North (Sales)"));
    expect(shown("Team")).toContain("Sales North (Sales)");
    expect(shown("Reporting Manager")).toBe("Amit Admin");
  });

  it("asks again each time the form opens, so a team made meanwhile is there", async () => {
    const { rerender } = render(form({ open: false }));
    expect(listTeamOptions).not.toHaveBeenCalled();
    rerender(form());
    await waitFor(() => expect(listTeamOptions).toHaveBeenCalledTimes(1));
    rerender(form({ open: false }));
    rerender(form());
    await waitFor(() => expect(listTeamOptions).toHaveBeenCalledTimes(2));
  });
});

describe("the other pickers", () => {
  it("Reporting Manager: says it could not load, and Retry brings the people", async () => {
    fetchUserDropdown.mockRejectedValueOnce(new Error("network"));
    render(form());
    await openPicker("Reporting Manager");
    expect(await screen.findByText("Couldn't load people")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByTitle("Mona Manager")).toBeInTheDocument();
  });

  it.each([["Department", "Couldn't load your added departments", "Drone Survey"], ["Designation", "Couldn't load your added designations", "Site Lead"]])(
    "%s: keeps the standard list, says the added ones are missing, and Retry brings them",
    async (label, message, added) => {
      getOrgOptions.mockRejectedValueOnce(new Error("network"));
      render(form());
      await openPicker(label);
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(document.querySelectorAll(".ant-select-item-option").length).toBeGreaterThan(0);
      await userEvent.click(screen.getByRole("button", { name: "Retry" }));
      expect(await screen.findByTitle(added)).toBeInTheDocument();
    }
  );
});
